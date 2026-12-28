class_name LevelExit
extends Area2D
## Transitions to next stage with cinematic screen fade, or triggers Victory if final stage.

@export var next_scene_path: String = "res://scenes/levels/level_02_military_base.tscn"


func _ready() -> void:
	body_entered.connect(_on_body_entered)


func _on_body_entered(body: Node) -> void:
	if not body.is_in_group("player"):
		return
	AudioManager.play_sfx("victory")
	if next_scene_path != "" and ResourceLoader.exists(next_scene_path):
		Transition.change_scene_faded(next_scene_path)
	else:
		GameState.trigger_victory()
