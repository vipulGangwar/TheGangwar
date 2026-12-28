extends Control
## Main menu controller launching Stage 1 (Jungle) or Stage 2 (Military Base).

const LEVEL_1_SCENE: String = "res://scenes/levels/level_01_jungle.tscn"
const LEVEL_2_SCENE: String = "res://scenes/levels/level_02_military_base.tscn"


func _ready() -> void:
	get_tree().paused = false
	$CenterBox/StartButton.pressed.connect(_on_start_pressed)
	$CenterBox/Stage2Button.pressed.connect(_on_stage2_pressed)
	$CenterBox/QuitButton.pressed.connect(_on_quit_pressed)


func _on_start_pressed() -> void:
	get_tree().change_scene_to_file(LEVEL_1_SCENE)


func _on_stage2_pressed() -> void:
	get_tree().change_scene_to_file(LEVEL_2_SCENE)


func _on_quit_pressed() -> void:
	get_tree().quit()
