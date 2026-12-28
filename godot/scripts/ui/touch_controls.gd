extends CanvasLayer
## Responsive Android virtual touch controls mapped cleanly to InputMap actions.
## Auto-shown on touch/Android devices; toggleable via the HUD PAD button on PC.

@onready var root_control: Control = $Root
@onready var joystick: Control = $Root/JoystickArea
@onready var knob: Control = $Root/JoystickArea/Knob

var _joy_index: int = -1
var _joy_center: Vector2 = Vector2.ZERO
var _max_radius: float = 52.0


func _ready() -> void:
	layer = 12
	var is_mobile: bool = OS.has_feature("android") or OS.has_feature("ios") or DisplayServer.is_touchscreen_available()
	root_control.visible = is_mobile

	_bind_action_btn($Root/ActionButtons/FireBtn, "shoot")
	_bind_action_btn($Root/ActionButtons/JumpBtn, "jump")
	_bind_action_btn($Root/TopButtons/GrenadeBtn, "grenade")
	_bind_action_btn($Root/TopButtons/ReloadBtn, "reload")
	_bind_action_btn($Root/TopButtons/SwapBtn, "switch_weapon")


func set_controls_visible(show_pad: bool) -> void:
	root_control.visible = show_pad
	if not show_pad:
		_release_directions()
		for act: String in ["shoot", "jump", "grenade", "reload", "switch_weapon"]:
			Input.action_release(act)


func toggle_controls() -> bool:
	var next_val: bool = not root_control.visible
	set_controls_visible(next_val)
	return next_val


func _bind_action_btn(btn: BaseButton, action_name: String) -> void:
	btn.button_down.connect(func() -> void:
		Input.action_press(action_name)
	)
	btn.button_up.connect(func() -> void:
		Input.action_release(action_name)
	)


func _input(event: InputEvent) -> void:
	if not root_control.visible:
		return

	if event is InputEventScreenTouch:
		var te := event as InputEventScreenTouch
		var rect := joystick.get_global_rect()
		if te.pressed and rect.has_point(te.position) and _joy_index == -1:
			_joy_index = te.index
			_joy_center = rect.get_center()
			_update_joystick(te.position)
		elif not te.pressed and te.index == _joy_index:
			_joy_index = -1
			knob.position = (joystick.size - knob.size) * 0.5
			_release_directions()
	elif event is InputEventScreenDrag:
		var de := event as InputEventScreenDrag
		if de.index == _joy_index:
			_update_joystick(de.position)


func _update_joystick(touch_pos: Vector2) -> void:
	var delta_vec: Vector2 = touch_pos - _joy_center
	if delta_vec.length() > _max_radius:
		delta_vec = delta_vec.normalized() * _max_radius
	knob.position = (joystick.size - knob.size) * 0.5 + delta_vec

	var dead: float = 14.0
	_set_dir("move_left", delta_vec.x < -dead)
	_set_dir("move_right", delta_vec.x > dead)
	_set_dir("aim_up", delta_vec.y < -dead)
	_set_dir("crouch", delta_vec.y > dead)


func _set_dir(action_name: String, pressed: bool) -> void:
	if pressed:
		Input.action_press(action_name)
	else:
		Input.action_release(action_name)


func _release_directions() -> void:
	for act: String in ["move_left", "move_right", "aim_up", "crouch"]:
		Input.action_release(act)
