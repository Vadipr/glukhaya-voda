extends Node3D

var pores: PackedVector3Array
var outward := Vector3.UP
var worms: Array[Node3D] = []

static func larva_segment() -> SphereMesh:
	var mesh := SphereMesh.new()
	mesh.radius = .018
	mesh.height = .036
	mesh.radial_segments = 6
	mesh.rings = 3
	var enamel := StandardMaterial3D.new()
	enamel.albedo_color = Color("#d6c492")
	enamel.roughness = .73
	enamel.emission_enabled = true
	enamel.emission = Color("#766044")
	enamel.emission_energy_multiplier = .32
	mesh.material = enamel
	return mesh

static func burst_larva() -> ArrayMesh:
	var ring := larva_segment()
	var surface := SurfaceTool.new()
	surface.begin(Mesh.PRIMITIVE_TRIANGLES)
	surface.set_material(ring.material)
	for i in 5:
		var taper := .54+.39*sin(PI*(i+1)/6.0)
		var offset := Vector3(.012*sin(i*PI*.23),(i-2)*.018,0)
		surface.append_from(ring,0,Transform3D(Basis.from_scale(Vector3.ONE*taper),offset))
	return surface.commit()

func setup(points: PackedVector3Array, normal: Vector3, count: int) -> void:
	pores = points
	outward = normal
	var pit := SphereMesh.new()
	pit.radius = .026
	pit.height = .052
	pit.radial_segments = 7
	pit.rings = 2
	var recess := StandardMaterial3D.new()
	recess.albedo_color = Color("#1c140d")
	pit.material = recess
	for at in pores:
		var opening := MeshInstance3D.new()
		opening.mesh = pit
		opening.position = at
		opening.scale = Vector3(1,.22,1) if normal==Vector3.UP else Vector3(1,1,.22)
		add_child(opening)
	var segment := larva_segment()
	for i in count:
		var worm := Node3D.new()
		add_child(worm)
		worms.append(worm)
		for j in 5:
			var ring := MeshInstance3D.new()
			ring.mesh = segment
			ring.scale = Vector3.ONE*(.64+.32*sin(PI*(j+1)/6.0))
			worm.add_child(ring)
	crawl(0)

func crawl(time: float) -> void:
	for i in worms.size():
		var cycle := time/(1.55+i*.21)+i*.73
		var leg := floori(cycle)
		var from := pores[posmod(leg+i,pores.size())]
		var to := pores[posmod(leg+i+1,pores.size())]
		var lateral := (to-from).cross(outward).normalized()
		for j in worms[i].get_child_count():
			var ring: MeshInstance3D = worms[i].get_child(j)
			var progress := fposmod(cycle,1.0)*1.32-.04-j*.059
			var t := clampf(progress,0,1)
			ring.visible = progress>=0 and progress<=1
			ring.position = from.lerp(to,t)+outward*(.02+.057*sin(PI*t))
			ring.position += lateral*(sin(time*17.0-j*.91)*.016*sin(PI*t))
