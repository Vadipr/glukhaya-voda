extends Node3D

const REEL := [
	["idle",.70,0.0], ["skitter",.75,.80], ["skitter",.75,.80],
	["slash_right",.72,0.0], ["idle",.32,0.0], ["slash_left",.72,0.0],
	["recoil",.58,0.0], ["collapse",1.20,0.0], ["hold",.42,0.0],
]
@onready var model: Node3D = $GroundCrawler
@onready var player: AnimationPlayer = $GroundCrawler/AnimationPlayer
var elapsed := 0.0

func _ready() -> void:
	player.callback_mode_process = AnimationMixer.ANIMATION_CALLBACK_MODE_PROCESS_MANUAL

func _process(dt: float) -> void:
	var total := 0.0
	for shot in REEL:
		total += shot[1]
	elapsed = fmod(elapsed+dt,total)
	var remaining := elapsed
	var distance := 0.0
	for shot in REEL:
		if remaining>=shot[1]:
			remaining -= shot[1]
			distance += shot[2]
			continue
		var phase: float = remaining/shot[1]
		distance += shot[2]*phase
		var clip: String = "collapse" if shot[0]=="hold" else shot[0]
		if player.assigned_animation!=clip:
			player.play(clip)
		player.seek(1.0 if shot[0]=="hold" else phase,true)
		break
	model.position.z = .8-distance
	var focus := model.position+Vector3(0,.64,-.10)
	$Camera.position = focus+Vector3(2.42,.51,-3.15)
	$Camera.look_at(focus)
