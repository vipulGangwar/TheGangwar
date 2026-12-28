class_name Checkpoint
extends Area2D
## Updates player respawn position when crossed.

var _activated: bool = false
@onready var _beacon: Polygon2D = $Beacon


func _ready() -> void:
	body_entered.connect(_on_body_entered)


func _on_body_entered(body: Node) -> void:
	if _activated or not body.is_in_group("player"):
		return
	_activated = true
	GameState.set_checkpoint(global_position + Vector2(0.0, -24.0))
	if _beacon:
		_beacon.color = Color(0.2, 0.95, 0.55)
	AudioManager.play_sfx("victory")
