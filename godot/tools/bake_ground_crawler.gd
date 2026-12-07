extends "res://godot/tools/bake_enemy_models.gd"
## Rig the existing crouched, shell-backed crawler using its original mesh builder.
## Run with --headless --path . --script res://godot/tools/bake_ground_crawler.gd

const CENTER := Vector3(0,.78,.10)
var skeleton := Skeleton3D.new()
var combined := SurfaceTool.new()
var mask_surface := SurfaceTool.new()
var shell_surface := SurfaceTool.new()
var shell_stage := 0
var rest_points: Array[Vector3] = []
var limbs: Array[Dictionary] = []
var clips := AnimationLibrary.new()

func _initialize() -> void:
	material = load(OUT+"mineral_and_canvas.res")
	model_root = Node3D.new()
	model_root.name = "GroundCrawler"
	skeleton.name = "Skeleton3D"
	model_root.add_child(skeleton)
	skeleton.owner = model_root
	bone("Shell",-1,CENTER)
	bone("Mask",0,Vector3(0,.87,-.37))
	for tool in [combined,mask_surface,shell_surface]:
		tool.begin(Mesh.PRIMITIVE_TRIANGLES)
		tool.set_material(material)
	for s: float in [-1,1]:
		var hip := Vector3(s*.27,.73,.30)
		var knee := Vector3(s*.57,.42,0)
		var ankle := Vector3(s*.46,.11,.55)
		var leg_bones := chain("Hip","Knee","Foot",s,hip,knee,ankle,false)
		part(model_root,Vector3.ZERO)
		leg(hip,knee,ankle,1.48)
		collect(leg_bones)
	part(model_root,Vector3.ZERO)
	crawler()
	collect({},0,shell_surface)
	finish_skin("CarapaceAndLimbs",combined)
	finish_skin("MaskMesh",mask_surface)
	finish_skin("DorsalShell",shell_surface)
	skeleton.reset_bone_poses()
	for clip in ["idle","skitter","slash_right","slash_left","slash_finisher","recoil","collapse_back","collapse_left","collapse_right","feeding","reveal"]:
		bake_motion(clip)
	var player := AnimationPlayer.new()
	player.name = "AnimationPlayer"
	model_root.add_child(player)
	player.owner = model_root
	player.add_animation_library("",clips)
	player.autoplay = "idle"
	var packed := PackedScene.new()
	if packed.pack(model_root)==OK:
		save_resource(packed,OUT+"crawler.tscn")
	else:
		errors = true
	print(triangles," triangles; ",skeleton.get_bone_count()," bones; ",clips.get_animation_list())
	model_root.free()
	quit(1 if errors else 0)

func finish_skin(label: String, tool: SurfaceTool) -> void:
	tool.index()
	var body_mesh := MeshInstance3D.new()
	body_mesh.name = label
	body_mesh.mesh = tool.commit()
	skeleton.add_child(body_mesh)
	body_mesh.owner = model_root
	body_mesh.skeleton = NodePath("..")
	body_mesh.skin = skeleton.create_skin_from_rest_transforms()
	body_mesh.custom_aabb = AABB(Vector3(-1.3,-.15,-1.7),Vector3(2.6,2.1,3.0))

func bone(label: String,parent: int,point: Vector3) -> int:
	var i := skeleton.add_bone(label)
	skeleton.set_bone_parent(i,parent)
	var offset := point-rest_points[parent] if parent>=0 else point
	skeleton.set_bone_rest(i,Transform3D(Basis.IDENTITY,offset))
	rest_points.append(point)
	return i

func chain(first: String,second: String,last: String,s: float,a: Vector3,b: Vector3,c: Vector3,is_arm: bool) -> Dictionary:
	var suffix := "L" if s<0 else "R"
	var i := bone(first+suffix,0,a)
	bone(second+suffix,i,b)
	bone(last+suffix,i+1,c)
	var limb := {"index":i,"side":s,"arm":is_arm,"a":a,"b":b,"c":c}
	limbs.append(limb)
	return limb

func collect(limb: Dictionary,rigid := 0, target: SurfaceTool = null) -> void:
	var destination := target if target!=null else combined
	var arrays := surface.commit_to_arrays()
	var points: PackedVector3Array = arrays[Mesh.ARRAY_VERTEX]
	for i in points.size():
		var p := points[i]
		if limb.is_empty():
			destination.set_bones(PackedInt32Array([rigid,0,0,0]))
			destination.set_weights(PackedFloat32Array([1,0,0,0]))
		else:
			# Rings at each hinge blend across a narrow band. Foot and blade tips
			# below the final hinge follow the end bone rigidly.
			var top := smoothstep(limb.b.y-.052,limb.b.y+.052,p.y)
			var end := 1.0-smoothstep(limb.c.y-.015,limb.c.y+.033,p.y)
			destination.set_bones(PackedInt32Array([limb.index,limb.index+1,limb.index+2,0]))
			destination.set_weights(PackedFloat32Array([top,1-top-end,end,0]))
		destination.set_uv(arrays[Mesh.ARRAY_TEX_UV][i])
		destination.set_color(arrays[Mesh.ARRAY_COLOR][i])
		destination.set_normal(arrays[Mesh.ARRAY_NORMAL][i])
		destination.add_vertex(p)

# The original builder draws the shell, mask, arms and dorsal ridges in order.
# Capture its unmodified geometry when it changes anatomical region.
func organ(center: Vector3,normal: Vector3,rx: float,ry: float,depth: float,hood: float,sectors: int) -> void:
	collect({},0,shell_surface)
	part(model_root,Vector3.ZERO)
	super.organ(center,normal,rx,ry,depth,hood,sectors)
	collect({},1,mask_surface)
	part(model_root,Vector3.ZERO)

func oval(rows: Array,sides: int,tile: int,rag := 0.0) -> void:
	super.oval(rows,sides,tile,rag)
	if shell_stage==0:
		collect({})
		part(model_root,Vector3.ZERO)
	shell_stage += 1

func arm(shoulder: Vector3,elbow: Vector3,wrist: Vector3,tip: Vector3,side: float,bulk: float) -> void:
	var limb := chain("Shoulder","Elbow","Scalpel",side,shoulder,elbow,wrist,true)
	super.arm(shoulder,elbow,wrist,tip,side,bulk)
	collect(limb)
	part(model_root,Vector3.ZERO)

func rotations(clip: Animation,i: int,t: float,q: Quaternion) -> void:
	var path := NodePath("Skeleton3D:"+skeleton.get_bone_name(i))
	var track := clip.find_track(path,Animation.TYPE_ROTATION_3D)
	if track<0:
		track = clip.add_track(Animation.TYPE_ROTATION_3D)
		clip.track_set_path(track,path)
	clip.rotation_track_insert_key(track,t,q.normalized())

func solve_limb(clip: Animation,limb: Dictionary,t: float,target: Vector3,body: Quaternion,offset: Vector3,end: Quaternion) -> void:
	var upper: Vector3 = limb.b-limb.a
	var lower: Vector3 = limb.c-limb.b
	var reach: Vector3 = CENTER+body.inverse()*(target-CENTER-offset)-limb.a
	var direction := reach.normalized()
	var distance := clampf(reach.length(),absf(upper.length()-lower.length())+.001,upper.length()+lower.length()-.001)
	var along := (upper.length_squared()-lower.length_squared()+distance*distance)/(2*distance)
	var outward := (upper-direction*direction.dot(upper)).normalized()
	var bend := direction*along+outward*sqrt(maxf(0,upper.length_squared()-along*along))
	var q1 := Quaternion(upper.normalized(),bend.normalized())
	var q2 := Quaternion(lower.normalized(),(direction*distance-bend).normalized())
	rotations(clip,limb.index,t,q1)
	rotations(clip,limb.index+1,t,q1.inverse()*q2)
	rotations(clip,limb.index+2,t,q2.inverse()*body.inverse()*end)

func bake_motion(label: String) -> void:
	var clip := Animation.new()
	clip.length = 1.0
	var walk := label=="skitter"
	var slash := label.begins_with("slash")
	var dying := label.begins_with("collapse")
	var fall_side := -1.0 if label=="collapse_left" else 1.0 if label=="collapse_right" else 0.0
	var side := -1.0 if label=="slash_left" else 1.0
	if label in ["idle","skitter","feeding"]:
		clip.loop_mode = Animation.LOOP_LINEAR
	if slash:
		clip.add_marker(&"contact",.5)
	var move := clip.add_track(Animation.TYPE_POSITION_3D)
	clip.track_set_path(move,NodePath("Skeleton3D:Shell"))
	for i in 33:
		var t := i/32.0
		var wave := sin(TAU*t)
		var wind := smoothstep(0,.30,t)*(1-smoothstep(.30,.5,t)) if slash else 0.0
		var cut := smoothstep(.30,.5,t)*(1-smoothstep(.52,.92,t)) if slash else 0.0
		var hurt := smoothstep(0,.13,t)*(1-smoothstep(.2,1,t)) if label=="recoil" else 0.0
		var fall := smoothstep(.23,.89,t) if dying else 0.0
		var convulse := sin(t*TAU*5.7)*smoothstep(0,.085,t)*(1-smoothstep(.35,.76,t)) if dying else 0.0
		var feed := .5+.5*wave if label=="feeding" else (1-smoothstep(0,.48,t))*.5 if label=="reveal" else 0.0
		var scan := sin(PI*smoothstep(.10,.99,t)) if label=="reveal" else 0.0
		var shift := wave if walk else 0.0
		var roll := .09*shift+side*.12*wind-.18*hurt+1.26*fall*fall_side+.23*convulse
		var back := 1.0-absf(fall_side)
		var body := Quaternion.from_euler(Vector3(.026*wave-.22*feed+.17*hurt-.12*cut+1.23*fall*back+.17*convulse,side*(.35*wind-.40*cut)+.07*shift,roll))
		var offset := Vector3(.047*shift+.22*fall*fall_side,.016*wave-.07*feed-.09*cut-.36*fall+.037*convulse,-.25*cut+.08*hurt+.28*fall*back)
		clip.position_track_insert_key(move,t,CENTER+offset)
		rotations(clip,0,t,body)
		rotations(clip,1,t,Quaternion.from_euler(Vector3(-.32*feed+.46*scan-.21*hurt,.14*wave+.63*scan-side*.18*wind,-.16*shift)))
		for limb in limbs:
			var s: float = limb.side
			var target: Vector3 = limb.c
			var end := Quaternion.IDENTITY
			if walk:
				# A front blade and the opposite hind foot advance together.
				var phase := fposmod(t+(.5 if (s<0)!=bool(limb.arm) else 0.0),1.0)
				var swing := clampf((phase-.55)/.45,0,1)
				target.z += lerpf(-.22,.22,phase/.55) if phase<.55 else lerpf(.22,-.22,smoothstep(0,1,swing))
				target.y += (.17 if limb.arm else .12)*sin(PI*swing)
				end = Quaternion(Vector3.RIGHT,.15*sin(PI*swing))
			if limb.arm:
				target += Vector3(s*.12*hurt,.11*hurt,.09*hurt)
				if s==side and slash:
					target += Vector3(s*(.19*wind-.32*cut),.32*wind+.20*cut,.19*wind-.44*cut)
					end = Quaternion.from_euler(Vector3(-.58*wind+1.00*cut,s*.82*cut,-s*.43*wind))
					if label=="slash_finisher":
						target += Vector3(.21*wind-.24*cut,.28*wind+.52*cut,-.08*cut)
						end = Quaternion.from_euler(Vector3(-.68*wind+1.54*cut,.38*wind-1.42*cut,-.67*wind+.92*cut))
				target += Vector3(s*.03*feed,.07*feed,-.10*feed)
				target += Vector3(s*.22*fall+.091*convulse,.16*absf(convulse)-.14*fall,-.06*fall)
				end = end.slerp(Quaternion(Vector3.RIGHT,1.24),fall)
			else:
				target += Vector3(s*.15*fall,.10*absf(convulse),.13*fall)
			solve_limb(clip,limb,t,target,body,offset,end)
	clips.add_animation(label,clip)
