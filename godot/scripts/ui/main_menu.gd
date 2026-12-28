extends Control
## Main menu controller launching the Jungle stage.

const LEVEL_SCENE: String = "res://scenes/levels/level_01_jungle.tscn"


func _ready() -> void:
	get_tree().paused = false
	$CenterBox/StartButton.pressed.connect(_on_start_pressed)
	$CenterBox/QuitButton.pressed.connect(_on_quit_pressed)


func _on_start_pressed() -> void:
	get_tree().change_scene_to_file(LEVEL_SCENE)


func _on_quit_pressed() -> void:
	get_tree().quit()
