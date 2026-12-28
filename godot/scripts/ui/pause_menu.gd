extends CanvasLayer
## Pause menu overlay toggled by Esc or P.

@onready var panel: PanelContainer = $PausePanel


func _ready() -> void:
	process_mode = Node.PROCESS_MODE_ALWAYS
	panel.visible = false
	$PausePanel/VBox/ResumeButton.pressed.connect(_toggle_pause)
	$PausePanel/VBox/RestartButton.pressed.connect(_on_restart)
	$PausePanel/VBox/MenuButton.pressed.connect(_on_menu)


func _unhandled_input(event: InputEvent) -> void:
	if event.is_action_pressed("pause") and not GameState.is_ended:
		_toggle_pause()


func _toggle_pause() -> void:
	var paused: bool = not get_tree().paused
	get_tree().paused = paused
	panel.visible = paused


func _on_restart() -> void:
	get_tree().paused = false
	get_tree().reload_current_scene()


func _on_menu() -> void:
	get_tree().paused = false
	get_tree().change_scene_to_file("res://scenes/ui/main_menu.tscn")
