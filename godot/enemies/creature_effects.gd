extends RefCounted

const Larvae := preload("res://godot/enemies/crawler_larvae.gd")
const CLOUD_TIME := 3.0
const CLOUD_RADIUS := 1.55

static func spray(parent: Node3D, at: Vector3, tint: Color, count: int, larva := false) -> void:
	var burst := CPUParticles3D.new()
	burst.emitting = false
	burst.one_shot = true
	burst.amount = count
	burst.lifetime = .93 if larva else .56
	burst.explosiveness = .98
	burst.local_coords = false
	burst.direction = Vector3.UP
	burst.spread = 83.0
	burst.gravity = Vector3(0,-8.6,0)
	burst.initial_velocity_min = 1.5
	burst.initial_velocity_max = 3.8
	burst.angular_velocity_min = -380.0
	burst.angular_velocity_max = 420.0
	burst.scale_amount_min = .52
	burst.scale_amount_max = 1.18
	if larva:
		burst.mesh = Larvae.burst_larva()
	else:
		var chunk := BoxMesh.new()
		chunk.size = Vector3(.075,.056,.061)
		var material := StandardMaterial3D.new()
		material.albedo_color = tint
		chunk.material = material
		burst.mesh = chunk
	parent.add_child(burst)
	burst.global_position = at
	burst.finished.connect(burst.queue_free)
	burst.emitting = true

static func cloud(parent: Node3D, at: Vector3) -> CPUParticles3D:
	var fog := CPUParticles3D.new()
	fog.name = "RotCloud"
	fog.emitting = false
	fog.one_shot = true
	fog.amount = 58
	fog.lifetime = 2.58
	fog.explosiveness = .70
	fog.lifetime_randomness = .16
	fog.direction = Vector3.UP
	fog.spread = 84.0
	fog.gravity = Vector3(0,.14,0)
	fog.initial_velocity_min = .18
	fog.initial_velocity_max = .61
	fog.scale_amount_min = .58
	fog.scale_amount_max = 1.48
	fog.emission_shape = CPUParticles3D.EMISSION_SHAPE_SPHERE
	fog.emission_sphere_radius = .43
	fog.color_ramp = Gradient.new()
	fog.color_ramp.offsets = PackedFloat32Array([0.0,.22,.59,1.0])
	fog.color_ramp.colors = PackedColorArray([Color(1,1,1,0),Color(1,1,1,.73),Color(.74,.70,.46,.40),Color(.55,.53,.35,0)])
	var mesh := QuadMesh.new()
	mesh.size = Vector2(1.34,.97)
	var texture := GradientTexture2D.new()
	texture.gradient = Gradient.new()
	texture.gradient.offsets = PackedFloat32Array([0.0,.39,1.0])
	texture.gradient.colors = PackedColorArray([Color(.48,.43,.22,.52),Color(.44,.40,.22,.33),Color(.30,.28,.16,0)])
	texture.fill = GradientTexture2D.FILL_RADIAL
	texture.fill_from = Vector2(.5,.5)
	texture.fill_to = Vector2(1.0,.5)
	var material := StandardMaterial3D.new()
	material.albedo_texture = texture
	material.billboard_mode = BaseMaterial3D.BILLBOARD_ENABLED
	material.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	material.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	material.vertex_color_use_as_albedo = true
	mesh.material = material
	fog.mesh = mesh
	parent.add_child(fog)
	fog.global_position = at
	fog.emitting = true
	return fog
