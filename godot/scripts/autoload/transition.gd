extends CanvasLayer
## Smooth cinematic screen fade transitions between missions and stages.

var _rect: ColorRect


func _ready() -> void:
	layer = 50
	process_mode = Node.PROCESS_MODE_ALWAYS
	_rect = ColorRect.new()
	_rect.color = Color(0.02, 0.02, 0.03, 0.0)
	_rect.mouse_filter = Control.MOUSE_FILTER_IGNORE
	_rect.set_anchors_preset(Control.PRESET_FULL_RECT)
	add_child(_rect)


func change_scene_faded(scene_path: String, duration: float = 0.35) -> void:
	if not ResourceLoader.exists(scene_path):
		return
	var tween_out := create_tween()
	tween_out.tween_property(_rect, "color:a", 1.0, duration)
	await tween_out.finished
	get_tree().paused = false
	get_tree().change_scene_to_file(scene_path)
	var tween_in := create_tween()
	tween_in.tween_property(_rect, "color:a", 0.0, duration)
