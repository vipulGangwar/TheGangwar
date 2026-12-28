extends Node2D
## Level 01 (Jungle): manages atmospheric sunlight sway, river shimmer, screen shake & run setup.

@onready var player: Player = $Player
@onready var camera: Camera2D = $Player/Camera2D
@onready var sunbeams: Node2D = $Atmosphere/Sunbeams
@onready var river_highlight: Polygon2D = $WorldGeometry/RiverHighlight

var _shake_amount: float = 0.0
var _time: float = 0.0


func _ready() -> void:
	GameState.reset_run(player.global_position if player else Vector2(180.0, 610.0), "STAGE 1: JUNGLE")
	AudioManager.play_music("res://assets/audio/music_jungle.ogg")
	if player:
		player.fired.connect(_on_player_fired)
		player.damaged.connect(_on_player_damaged)
	for enemy: Node in get_tree().get_nodes_in_group("enemies"):
		if enemy.has_signal("died"):
			enemy.died.connect(_on_enemy_died)


func _process(delta: float) -> void:
	_time += delta

	# Gentle swaying volumetric sunlight shafts
	if sunbeams:
		for i: int in sunbeams.get_child_count():
			var beam := sunbeams.get_child(i) as Polygon2D
			if beam:
				beam.modulate.a = 0.075 + sin(_time * 0.7 + float(i) * 1.4) * 0.025
				beam.position.x = sin(_time * 0.35 + float(i)) * 18.0

	# Animated shimmering jungle river strip
	if river_highlight:
		river_highlight.modulate.a = 0.28 + sin(_time * 2.8) * 0.1
		river_highlight.position.y = sin(_time * 2.1) * 2.5

	if camera == null:
		return
	if _shake_amount > 0.1:
		_shake_amount = maxf(0.0, _shake_amount - delta * 28.0)
		camera.offset = Vector2(
			randf_range(-_shake_amount, _shake_amount),
			randf_range(-_shake_amount, _shake_amount)
		)
	else:
		camera.offset = Vector2.ZERO


func add_shake(amount: float) -> void:
	_shake_amount = maxf(_shake_amount, amount)


func _on_player_fired(_dir: Vector2) -> void:
	add_shake(2.2)


func _on_player_damaged(_hp: int) -> void:
	add_shake(10.0)


func _on_enemy_died(_score: int, _pos: Vector2) -> void:
	add_shake(5.5)
