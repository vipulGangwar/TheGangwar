extends Node2D
## Level 02 (Military Base): sets stage metadata, resets HP/grenades, keeps score/lives, and handles shake.

@export var stage_title: String = "STAGE 2: MILITARY BASE"

@onready var player: Player = $Player
@onready var camera: Camera2D = $Player/Camera2D

var _shake_amount: float = 0.0


func _ready() -> void:
	var keep_progress: bool = GameState.lives > 0 and GameState.score > 0
	GameState.reset_run(player.global_position if player else Vector2(180.0, 610.0), stage_title, keep_progress)
	AudioManager.play_music("res://assets/audio/music_military_base.ogg")
	if player:
		player.fired.connect(_on_player_fired)
		player.damaged.connect(_on_player_damaged)
	for enemy: Node in get_tree().get_nodes_in_group("enemies"):
		if enemy.has_signal("died"):
			enemy.died.connect(_on_enemy_died)


func _process(delta: float) -> void:
	if camera == null:
		return
	if _shake_amount > 0.1:
		_shake_amount = max(0.0, _shake_amount - delta * 28.0)
		camera.offset = Vector2(
			randf_range(-_shake_amount, _shake_amount),
			randf_range(-_shake_amount, _shake_amount)
		)
	else:
		camera.offset = Vector2.ZERO


func add_shake(amount: float) -> void:
	_shake_amount = max(_shake_amount, amount)


func _on_player_fired(_dir: Vector2) -> void:
	add_shake(2.2)


func _on_player_damaged(_hp: int) -> void:
	add_shake(10.0)


func _on_enemy_died(_score: int, _pos: Vector2) -> void:
	add_shake(6.0)
