extends "res://godot/tools/bake_enemy_models.gd"
## Bake only the ceiling variant. Model coordinates are in metres below the ceiling.

const STALK := 1.65
const DIVE := 1.0
var rig: Node3D
var library := AnimationLibrary.new()
var rest := {}
var legs := []

func _initialize() -> void:
	material = load(OUT + "mineral_and_canvas.res").duplicate()
	# Keep the asymmetrical ivory face from the ceiling study in its own UV tile.
	var reference := Image.new()
	var path := ProjectSettings.globalize_path("res://Потолочный Ползун — засада и прыжок.png")
	if FileAccess.file_exists(path) and reference.load(path) == OK:
		var atlas := material.albedo_texture.get_image()
		var mask := reference.get_region(Rect2i(497,167,119,128))
		mask.resize(64,64,Image.INTERPOLATE_LANCZOS)
		atlas.blit_rect(mask,Rect2i(0,0,64,64),Vector2i(64,0))
		material.albedo_texture = ImageTexture.create_from_image(atlas)
	model_root = Node3D.new()
	model_root.name = "CeilingCrawler"
	rig = joint(model_root,"Body",Vector3(0,-0.27,0.12))
	build_trunk()
	build_mask()
	for s: float in [-1.0,1.0]:
		build_arm(s)
		build_leg(s)
	add_clips()
	var packed := PackedScene.new()
	if packed.pack(model_root) == OK:
		save_resource(packed,OUT+"ceiling_crawler.tscn")
	else:
		errors = true
	print("Ceiling crawler: ",triangles," triangles; clips: ",library.get_animation_list())
	model_root.free()
	quit(1 if errors else 0)

func joint(parent: Node3D, label: String, pivot: Vector3) -> Node3D:
	var node := Node3D.new()
	node.name = label
	node.position = pivot - Vector3(rest.get(parent,Vector3.ZERO))
	parent.add_child(node)
	node.owner = model_root
	rest[node] = pivot
	return node

func start_piece(node: Node3D) -> void:
	part(node,rest[node])

func build_trunk() -> void:
	start_piece(rig)
	loft([Vector3(0,-.22,.55),Vector3(0,-.24,.39),Vector3(.01,-.245,.19),
		Vector3(0,-.28,-.04),Vector3(0,-.30,-.24),Vector3(0,-.30,-.41),Vector3(0,-.34,-.53)],
		[.093,.165,.118,.145,.218,.204,.080],[.09,.12,.085,.10,.145,.128,.082],9,SKIN)
	for i in 4:
		var z := .30-i*.154
		var w := .135+i*.020
		loft([Vector3(0,-.263,z+.052),Vector3(.008,-.273,z),Vector3(0,-.271,z-.046)],
			[w*.91,w,w*.96],[.103,.127,.121],8,WRAP if i%2==0 else SHROUD)
	loft([Vector3(0,-.247,.53),Vector3(0,-.24,.44),Vector3(0,-.25,.31)],
		[.132,.182,.15],[.107,.145,.12],9,CLOTH)
	finish("WrappedRibcage")
	var fabric := joint(rig,"Tatters",Vector3(0,-.26,.39))
	start_piece(fabric)
	apron_flap(Vector3(-.097,-.30,.42),Vector3(-.16,-.95,.49),.079,SHROUD)
	apron_flap(Vector3(-.010,-.32,.37),Vector3(.012,-.76,.41),.067,CLOTH)
	apron_flap(Vector3(.091,-.29,.43),Vector3(.17,-.87,.52),.062,SHROUD)
	finish("TornHem")

func build_mask() -> void:
	var head := joint(rig,"Mask",Vector3(0,-.327,-.46))
	start_piece(head)
	loft([Vector3(0,-.32,-.42),Vector3(.01,-.35,-.53),Vector3(.016,-.41,-.625)],
		[.085,.087,.104],[.082,.084,.093],7,HIDE)
	organ(Vector3(.021,-.492,-.716),Vector3(0,-.42,-1),.146,.193,-.055,.245,10)
	finish("PorcelainHood")

func build_arm(s: float) -> void:
	var side := "Left" if s<0 else "Right"
	var shoulder := Vector3(s*.183,-.31,-.347)
	var elbow := Vector3(s*.444,-.57,-.25+s*.055)
	var wrist := Vector3(s*.48,-.77,-.411+s*.092)
	var end := Vector3(s*.545,-1.16,-.64+s*.115)
	var upper := joint(rig,side+"Shoulder",shoulder)
	start_piece(upper)
	loft([shoulder,shoulder.lerp(elbow,.29),shoulder.lerp(elbow,.65),elbow],
		[.075,.086,.055,.041],[.080,.078,.050,.044],7,SKIN)
	loft([shoulder.lerp(elbow,-.05),shoulder.lerp(elbow,.16),shoulder.lerp(elbow,.28)],
		[.069,.093,.083],[.083,.091,.083],8,SHROUD)
	finish("UpperArm")
	var forearm := joint(upper,"Forearm",elbow)
	start_piece(forearm)
	loft([elbow,elbow.lerp(wrist,.25),wrist],[.046,.063,.029],[.045,.060,.034],7,SKIN)
	loft([elbow.lerp(wrist,.79),wrist,wrist.lerp(end,.051)],[.043,.044,.032],[.038,.040,.026],6,HIDE)
	blade(wrist,end,s)
	finish("Scalpel")

func build_leg(s: float) -> void:
	var label := "LeftHip" if s<0 else "RightHip"
	var hip := Vector3(s*.128,-.24,.435)
	var knee := Vector3(s*.39,-.54,.70+s*.055)
	var ankle := Vector3(s*.49,-.083,.85+s*.16)
	var thigh := joint(rig,label,hip)
	start_piece(thigh)
	loft([hip,hip.lerp(knee,.24),hip.lerp(knee,.60),knee],
		[.085,.104,.074,.060],[.090,.105,.069,.056],7,SKIN)
	finish("Thigh")
	var shin := joint(thigh,"Knee",knee)
	start_piece(shin)
	loft([knee,knee.lerp(ankle,.22),knee.lerp(ankle,.72),ankle],
		[.062,.081,.039,.037],[.060,.073,.042,.034],7,SKIN)
	loft([knee.lerp(ankle,.49),knee.lerp(ankle,.69)],[.062,.049],[.058,.048],7,WRAP)
	finish("Shin")
	var foot := joint(shin,"Foot",ankle)
	start_piece(foot)
	var pad := ankle+Vector3(s*.024,.049,-.077)
	loft([ankle,pad,pad+Vector3(0,.01,-.065)],[.044,.067,.05],[.031,.029,.020],6,HIDE)
	for i in [-1,0,1]:
		var toe := pad+Vector3(i*.033,.008,-.03)
		var knuckle := toe+Vector3(i*.037,.018,-.073)
		var hook := knuckle+Vector3(i*.025,-.028,-.050)
		loft([toe,knuckle,hook,hook+Vector3(i*.008,.037,-.016)],
			[.022,.023,.014,.002],[.019,.018,.012,.002],5,SKIN)
	finish("CeilingHooks")
	legs.append({"thigh":thigh,"shin":shin,"foot":foot,"hip":hip,"knee":knee,"ankle":ankle,"side":s})

# Solve and bake the ankle targets into local joint rotations. At least one foot
# holds the ceiling through the crawl; the gait has no baked world translation.
func leg_pose(leg: Dictionary, target: Vector3) -> Array:
	var upper: Vector3 = leg.knee-leg.hip
	var lower: Vector3 = leg.ankle-leg.knee
	var reach: Vector3 = target-leg.hip
	var direction := reach.normalized()
	var distance := clampf(reach.length(),absf(upper.length()-lower.length())+.001,upper.length()+lower.length()-.001)
	var along := (upper.length_squared()-lower.length_squared()+distance*distance)/(2*distance)
	var pole := (upper-direction*upper.dot(direction)).normalized()
	var aim := direction*along+pole*sqrt(maxf(0,upper.length_squared()-along*along))
	var first := Quaternion(upper.normalized(),aim.normalized())
	var second := Quaternion(lower.normalized(),(direction*distance-aim).normalized())
	return [first,first.inverse()*second,second.inverse()]

func rotation_key(clip: Animation,node: Node3D,t: float,q: Quaternion) -> void:
	var path := model_root.get_path_to(node)
	var track := clip.find_track(path,Animation.TYPE_ROTATION_3D)
	if track < 0:
		track = clip.add_track(Animation.TYPE_ROTATION_3D)
		clip.track_set_path(track,path)
	clip.rotation_track_insert_key(track,t,q.normalized())

func add_clips() -> void:
	var player := AnimationPlayer.new()
	player.name="AnimationPlayer"
	model_root.add_child(player)
	player.owner=model_root
	for label: String in ["ceiling_idle","ceiling_crawl","ceiling_sprint","pounce"]:
		var jump := label=="pounce"
		var sprint := label=="ceiling_sprint"
		var walk := label=="ceiling_crawl" or sprint
		var clip := Animation.new()
		clip.length = DIVE if jump else STALK if walk else 3.2
		clip.loop_mode = Animation.LOOP_NONE if jump else Animation.LOOP_LINEAR
		var move := clip.add_track(Animation.TYPE_POSITION_3D)
		clip.track_set_path(move,model_root.get_path_to(rig))
		for i in 25:
			var f := i/24.0
			var t := f*clip.length
			var wave := sin(TAU*f)
			var coil := sin(PI*clampf(f/.30,0,1)) if jump else 0.0
			var launch := smoothstep(.30,.88,f) if jump else 0.0
			var lead := smoothstep(.02,.23,f) if jump else 0.0
			var drop := clampf((f-.28)/.72,0,1) if jump else 0.0
			var offset := Vector3(0,.033*coil-1.11*drop*drop,-.99*drop)
			var crawl_turn := Quaternion.IDENTITY
			if walk:
				offset += Vector3(.039*wave,-.025*absf(wave),0)
				crawl_turn = Quaternion.from_euler(Vector3(.043*cos(2*TAU*f),.095*wave,.075*wave))
			clip.position_track_insert_key(move,t,rig.position+offset)
			rotation_key(clip,rig,t,crawl_turn*Quaternion(Vector3.RIGHT,-.64*launch))
			rotation_key(clip,rig.get_node("Mask"),t,Quaternion.from_euler(Vector3(-.18*lead,-.20*lead+.085*wave*(1-launch),0)))
			rotation_key(clip,rig.get_node("Tatters"),t,Quaternion.from_euler(Vector3(-.91*launch,.04*wave,.075*wave)))
			for leg: Dictionary in legs:
				var phase := fmod(f+(0.5 if leg.side<0 else 0.0),1.0)
				var swing := sin(PI*clampf((phase-.54)/.46,0,1))
				var stride := lerpf(-.115,.115,phase/.54) if phase<=.54 else lerpf(.115,-.115,(phase-.54)/.46)
				if sprint:
					stride *= 2.8
				var target: Vector3 = leg.ankle + (Vector3(leg.side*.024*swing,-.10*swing,stride) if walk else Vector3.ZERO)
				target += Vector3(leg.side*.09*launch,-.033*coil-.095*launch,.57*launch)
				if walk:
					target = rig.position + crawl_turn.inverse()*(target-rig.position-offset)
				var angles := leg_pose(leg,target)
				rotation_key(clip,leg.thigh,t,angles[0])
				rotation_key(clip,leg.shin,t,angles[1])
				rotation_key(clip,leg.foot,t,angles[2]*crawl_turn.inverse()*Quaternion(Vector3.RIGHT,-.55*launch))
				var shoulder: Node3D = rig.get_node("LeftShoulder" if leg.side<0 else "RightShoulder")
				var sway: float = leg.side*wave*(.72 if sprint else .45 if walk else .043)
				rotation_key(clip,shoulder,t,Quaternion.from_euler(Vector3(sway+.32*launch,leg.side*.26*launch,leg.side*(.40*launch-.20*coil))))
				rotation_key(clip,shoulder.get_node("Forearm"),t,Quaternion.from_euler(Vector3(.45*coil-.24*launch-.4*sway,0,0)))
		library.add_animation(label,clip)
	for clip_name in ["floor_idle","floor_walk","floor_strike","floor_strike_left","floor_strike_finisher","land","floor_hit","kneeling","fallen"]:
		add_floor_clip(clip_name)
	add_transitions()
	player.add_animation_library("",library)
	player.autoplay = "ceiling_idle"

# Pose keys reuse the authored joint chains. Each entry specifies time, source
# pose and sample time, followed by local joint adjustments (in radians).
func pose_sequence(label: StringName, frames: Array) -> void:
	var result := Animation.new()
	result.length = 1.0
	var template := library.get_animation("ceiling_idle")
	for i in template.get_track_count():
		var kind := template.track_get_type(i)
		var path := template.track_get_path(i)
		var dest := result.add_track(kind)
		result.track_set_path(dest,path)
		for frame: Array in frames:
			var source := library.get_animation(frame[1])
			var track := source.find_track(path,kind)
			var adjustment: Dictionary = frame[3]
			if kind==Animation.TYPE_POSITION_3D:
				var p := source.position_track_interpolate(track,frame[2])
				result.position_track_insert_key(dest,frame[0],p+Vector3(adjustment.get("offset",Vector3.ZERO)))
			else:
				var q := source.rotation_track_interpolate(track,frame[2])
				q *= Quaternion.from_euler(adjustment.get(String(path),Vector3.ZERO))
				result.rotation_track_insert_key(dest,frame[0],q.normalized())
	library.add_animation(label,result)

func add_transitions() -> void:
	pose_sequence(&"climb",[
		[0,"floor_idle",0,{}],
		[.16,"land",.20,{"Body/Mask":Vector3(.58,0,0)}],
		[.43,"floor_idle",0,{"Body":Vector3(-.44,0,.13),"Body/LeftShoulder":Vector3(-1.75,0,-.25),"Body/RightShoulder":Vector3(-1.34,0,.30)}],
		[.73,"ceiling_crawl",.33,{"Body/LeftHip":Vector3(-.36,0,0),"Body/Tatters":Vector3(.55,0,.14)}],
		[.91,"ceiling_idle",0,{"Body/Mask":Vector3(-.16,0,0)}],
		[1,"ceiling_idle",0,{}]])
	pose_sequence(&"ceiling_death",[
		[0,"ceiling_idle",0,{}],
		[.12,"ceiling_idle",0,{"Body/Mask":Vector3(-.32,.22,0),"Body/LeftShoulder":Vector3(.55,0,-.21)}],
		[.27,"ceiling_idle",0,{"Body/LeftHip":Vector3(.85,0,.30),"Body/LeftHip/Knee":Vector3(-.65,0,0),"Body/RightShoulder":Vector3(-.71,0,.2)}],
		[.47,"ceiling_idle",0,{"Body":Vector3(-.48,0,1.12),"Body/Mask":Vector3(.26,-.32,0),"Body/LeftHip":Vector3(.6,0,0),"Body/RightShoulder":Vector3(.87,0,-.51),"Body/Tatters":Vector3(.92,0,0)}],
		[.65,"fallen",0,{"Body/Mask":Vector3(-.18,0,.17)}],
		[.73,"fallen",0,{"offset":Vector3(0,.065,0),"Body":Vector3(.06,0,-.14),"Body/LeftHip/Knee":Vector3(.22,0,0),"Body/RightShoulder":Vector3(.22,0,0)}],
		[.86,"fallen",0,{"Body/LeftShoulder/Forearm":Vector3(-.15,0,0)}],
		[1,"fallen",0,{}]])
	pose_sequence(&"floor_death",[
		[0,"floor_idle",0,{}],[.13,"floor_hit",.13,{"Body/Mask":Vector3(-.20,.12,0)}],
		[.30,"land",.20,{"Body":Vector3(-.06,.08,.23)}],
		[.45,"kneeling",0,{}],
		[.52,"kneeling",0,{"Body/Mask":Vector3(.20,-.16,.14),"Body/LeftShoulder":Vector3(-.14,0,.09)}],
		[.71,"fallen",0,{"offset":Vector3(0,.032,0),"Body":Vector3(.08,-.06,-.12)}],
		[.78,"fallen",0,{}],[.87,"fallen",0,{"Body/LeftShoulder/Forearm":Vector3(.12,0,-.08)}],
		[1,"fallen",0,{}]])

func add_floor_clip(label: String) -> void:
	var clip := Animation.new()
	clip.length = 1.0
	var walk := label=="floor_walk"
	var strike := label.begins_with("floor_strike")
	var attacking_side := -1.0 if label=="floor_strike_left" else 1.0
	var fallen := label=="fallen"
	var kneeling := label=="kneeling"
	clip.loop_mode = Animation.LOOP_LINEAR if walk or label=="floor_idle" else Animation.LOOP_NONE
	if strike:
		clip.add_marker(&"contact",.5)
	var move := clip.add_track(Animation.TYPE_POSITION_3D)
	clip.track_set_path(move,model_root.get_path_to(rig))
	for i in (1 if fallen or kneeling else 33):
		var t := i/32.0
		var wave := sin(TAU*t)
		# Anticipation, extension at the contact marker, then follow-through.
		var wind := smoothstep(0,.32,t)*(1-smoothstep(.32,.50,t)) if strike else 0.0
		var slash := smoothstep(.32,.50,t)*(1-smoothstep(.51,.91,t)) if strike else 0.0
		var follow := smoothstep(.5,.65,t)*(1-smoothstep(.65,1,t)) if strike else 0.0
		var impact := smoothstep(0,.20,t)*(1-smoothstep(.20,.95,t)) if label=="land" else 0.0
		var recoil := smoothstep(0,.13,t)*(1-smoothstep(.16,1,t)) if label=="floor_hit" else 0.0
		var breath := .013*wave if label=="floor_idle" else 0.0
		var lean := 1.23+breath+.16*wind-.38*slash-.46*impact+.27*recoil
		var sway := .08*wave if walk else 0.0
		var twist := attacking_side*(.42*wind-.52*slash-.28*follow)
		var attitude := Quaternion.from_euler(Vector3(lean,twist+sway,.14*recoil+sway*.5))
		var pelvis := Vector3(sway*.41,.94+breath-.17*impact-.07*recoil,.045*wind-.115*slash)
		if walk:
			pelvis.y += .035*cos(2*TAU*t)
		if kneeling:
			attitude = Quaternion.from_euler(Vector3(1.70,-.09,.24))
			pelvis = Vector3(.10,.43,.13)
		if fallen:
			attitude = Quaternion.from_euler(Vector3(.03,0,2.77))
			pelvis = Vector3(0,.17,.08)
		clip.position_track_insert_key(move,t,pelvis)
		rotation_key(clip,rig,t,attitude)
		rotation_key(clip,rig.get_node("Mask"),t,Quaternion.from_euler(Vector3(.35 if fallen else -.87+.24*impact-.23*recoil,-.6*twist,-.19*recoil)))
		var fabric_angle := -1.49 if fallen else -.21+.08*wave
		rotation_key(clip,rig.get_node("Tatters"),t,attitude.inverse()*Quaternion(Vector3.RIGHT,fabric_angle))
		for leg: Dictionary in legs:
			var step: float = leg.side*wave if walk else 0.0
			var foot_at := Vector3(leg.side*.20,.09,.065)
			if walk:
				# At constant actor speed the supporting foot is stationary in world space.
				var phase := fposmod(t+(.5 if leg.side<0 else 0.0),1.0)
				var swing := clampf((phase-.50)/.50,0,1)
				foot_at.z += lerpf(-.27,.27,phase*2) if phase<.50 else lerpf(.27,-.27,smoothstep(0,1,swing))
				foot_at.y += .13*sin(PI*swing)
			if kneeling:
				foot_at = Vector3(leg.side*.22,.08,.49 if leg.side>0 else .30)
			if fallen:
				foot_at = Vector3(leg.side*.34,.09,1.02+leg.side*.09)
			var local_target := rig.position+Vector3(attitude.inverse()*(foot_at-pelvis))
			var joints := leg_pose(leg,local_target)
			rotation_key(clip,leg.thigh,t,joints[0])
			rotation_key(clip,leg.shin,t,joints[1])
			rotation_key(clip,leg.foot,t,joints[2]*attitude.inverse()*Quaternion(Vector3.FORWARD,PI))
			var arm_joint: Node3D = rig.get_node("LeftShoulder" if leg.side<0 else "RightShoulder")
			var arm_pose := Quaternion.from_euler(Vector3(-.84+step*.43+.48*impact-.39*recoil,0,-leg.side*(.14+.35*impact)))
			var elbow_pose := Quaternion(Vector3.RIGHT,-.20-.27*step+.48*recoil)
			if strike and leg.side==attacking_side:
				# Aim each articulated segment in model space so the cutting edge
				# actually crosses the area in front of the actor at contact.
				var elbow: Node3D = arm_joint.get_node("Forearm")
				var upper_axis := elbow.position.normalized()
				var reach := Quaternion(upper_axis,Vector3(leg.side*.08,.05,-.36).normalized())
				var blade_axis := Vector3(leg.side*.10,-.58,-.40).normalized()
				var cutting := Quaternion(blade_axis,Vector3(-leg.side*.20,-.11,-.68).normalized())
				if label=="floor_strike_finisher":
					reach = Quaternion(upper_axis,Vector3(.06,.18,-.34).normalized())
					cutting = Quaternion(blade_axis,Vector3(-.32,.19,-.60).normalized())
				arm_pose *= Quaternion.from_euler(Vector3(.85*wind,leg.side*.70*wind,-leg.side*.46*wind))
				arm_pose = arm_pose.slerp(attitude.inverse()*reach,slash)
				arm_pose *= Quaternion(Vector3.UP,leg.side*.82*follow)
				elbow_pose = elbow_pose.slerp(reach.inverse()*cutting,slash)
			elif strike:
				arm_pose *= Quaternion.from_euler(Vector3(-.33*slash,.35*leg.side*wind,.32*leg.side*slash))
			if kneeling:
				var upper_axis: Vector3 = arm_joint.get_node("Forearm").position.normalized()
				var brace := Quaternion(upper_axis,Vector3(leg.side*.18,-.34,-.16).normalized())
				arm_pose = attitude.inverse()*brace
				elbow_pose = Quaternion(Vector3.RIGHT,-.21)
			if fallen:
				var upper_axis: Vector3 = arm_joint.get_node("Forearm").position.normalized()
				var flat_arm := Quaternion(upper_axis,Vector3(leg.side*.25,-.025,-.18).normalized())
				arm_pose = attitude.inverse()*flat_arm
				elbow_pose = flat_arm.inverse()*Quaternion(Vector3.RIGHT,1.03)
			rotation_key(clip,arm_joint,t,arm_pose)
			rotation_key(clip,arm_joint.get_node("Forearm"),t,elbow_pose)
	library.add_animation(label,clip)
