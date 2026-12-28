class_name LevelExit
extends Area2D
## Triggers Victory screen when the player clears the stage.


func _ready() -> void:
	body_entered.connect(_on_body_entered)


func _on_body_entered(body: Node) -> void:
	if not body.is_in_group("player"):
		return
	AudioManager.play_sfx("victory")
	GameState.trigger_victory()
