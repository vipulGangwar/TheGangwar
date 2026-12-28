class_name Player
extends CharacterBody2D
## RAVEN — Upgraded cinematic 2D run-and-gun commando controller.
## Includes explicit state machine, coyote time, jump buffering, sprint, recoil,
## ammo/reload, 1-5 weapon switching, shell casing ejection, footstep dust & mouse/touch aim.

signal damaged(current_hp: int)
signal fired(direction: Vector2)
signal state_changed(new_state: String)

enum AnimState {
	IDLE,
	RUN,
	SPRINT,
	JUMP,
	FALL,
	LAND,
	SHOOT,
	SHOOT_JUMP,
	CROUCH,
	RELOAD,
	THROW_GRENADE,
	HURT,
	DEATH,
}

@export var move_speed: float = 340.0
@export var sprint_speed: float = 470.0
@export var accel: float = 2400.0
@export var friction: float = 2100.0
@export var jump_velocity: float = -690.0
@export var gravity_force: float = 1780.0
@export var coyote_time: float = 0.12
@export var jump_buffer_time: float = 0.12
@export var bullet_scene: PackedScene
@export var grenade_scene: PackedScene
@export var weapon: WeaponData
@export var weapon_arsenal: Array[WeaponData] = []

var facing: int = 1
var is_crouching: bool = false
var current_state: AnimState = AnimState.IDLE

var _weapon_index: int = 0
var _ammo_by_weapon: Array[int] = []
var _is_reloading: bool = false
var _reload_timer: float = 0.0
var _fire_timer: float = 0.0
var _grenade_timer: float = 0.0
var _throw_anim_timer: float = 0.0
var _hurt_anim_timer: float = 0.0
var _land_anim_timer: float = 0.0
var _invuln_timer: float = 1.2
var _coyote_timer: float = 0.0
var _jump_buffer_timer: float = 0.0
var _muzzle_timer: float = 0.0
var _run_phase: float = 0.0
var _footstep_timer: float = 0.0
var _recoil_offset: float = 0.0
var _was_on_floor: bool = true
var _use_mouse_aim: bool = false
var _stand_height: float = 118.0
var _crouch_height: float = 76.0
var _base_sprite_y: float = -68.0

@onready var sprite: AnimatedSprite2D = $Sprite2D
@onready var collider: CollisionShape2D = $CollisionShape2D
@onready var muzzle: Marker2D = $Muzzle
@onready var muzzle_flash: Sprite2D = $Muzzle/Flash
@onready var muzzle_light: PointLight2D = $Muzzle/MuzzleLight
@onready var footstep_fx: CPUParticles2D = $FootstepDust
@onready var casing_fx: CPUParticles2D = $ShellCasings


func _ready() -> void:
	add_to_group("player")
	if weapon_arsenal.is_empty():
		if weapon == null:
			weapon = WeaponData.new()
		weapon_arsenal.append(weapon)
	else:
		weapon = weapon_arsenal[0]

	_ammo_by_weapon.clear()
	for w: WeaponData in weapon_arsenal:
		_ammo_by_weapon.append(w.mag_size if w != null else 30)

	_update_weapon_hud()
	if muzzle_flash:
		muzzle_flash.visible = false
	if collider and collider.shape is RectangleShape2D:
		_stand_height = (collider.shape as RectangleShape2D).size.y
	if sprite:
		_base_sprite_y = sprite.position.y


func _input(event: InputEvent) -> void:
	if event is InputEventMouseMotion:
		_use_mouse_aim = true
	elif event is InputEventScreenTouch or event is InputEventScreenDrag:
		_use_mouse_aim = false


func _physics_process(delta: float) -> void:
	if GameState.is_ended:
		_set_state(AnimState.DEATH if GameState.lives <= 0 else AnimState.IDLE)
		return

	_tick_timers(delta)
	_handle_weapon_selection()

	var input_x: float = Input.get_axis("move_left", "move_right")
	var wants_sprint: bool = Input.is_action_pressed("sprint") and absf(input_x) > 0.1 and not is_crouching
	var aim_up: bool = Input.is_action_pressed("aim_up")
	var hold_down: bool = Input.is_action_pressed("crouch")

	if input_x != 0.0 and not _use_mouse_aim:
		facing = 1 if input_x > 0.0 else -1

	_set_crouch(is_on_floor() and hold_down)

	# Smooth horizontal acceleration & deceleration
	var target_speed: float = sprint_speed if wants_sprint else move_speed
	if is_crouching:
		target_speed *= 0.35
	var desired_vx: float = input_x * target_speed
	var rate: float = accel if absf(input_x) > 0.05 else friction
	velocity.x = move_toward(velocity.x, desired_vx, rate * delta)

	# Coyote time & jump buffering for crisp platformer feel
	if is_on_floor():
		_coyote_timer = coyote_time
	else:
		velocity.y += gravity_force * delta

	if Input.is_action_just_pressed("jump"):
		_jump_buffer_timer = jump_buffer_time

	if _jump_buffer_timer > 0.0 and _coyote_timer > 0.0:
		velocity.y = jump_velocity
		_coyote_timer = 0.0
		_jump_buffer_timer = 0.0
		_spawn_dust_burst()
		AudioManager.play_sfx("jump")

	move_and_slide()

	# Detect landing for squash & dust
	if is_on_floor() and not _was_on_floor:
		_land_anim_timer = 0.14
		_spawn_dust_burst()
	_was_on_floor = is_on_floor()

	# Compute aim vector (Mouse on PC if moved, else 8-way directional)
	var aim_dir: Vector2 = _compute_aim_dir(input_x, aim_up, hold_down)
	if _use_mouse_aim:
		facing = 1 if aim_dir.x >= 0.0 else -1

	# Footstep dust when running or sprinting
	if is_on_floor() and absf(velocity.x) > 45.0:
		_footstep_timer -= delta
		if _footstep_timer <= 0.0:
			_footstep_timer = 0.2 if wants_sprint else 0.28
			_spawn_dust_burst()

	# Update muzzle position & rotation
	if muzzle:
		var base_y: float = -42.0 if is_crouching else -80.0
		muzzle.position = Vector2(facing * 36.0 - aim_dir.x * _recoil_offset, base_y - aim_dir.y * _recoil_offset) + aim_dir * 24.0
		muzzle.rotation = aim_dir.angle()
	if muzzle_flash:
		muzzle_flash.visible = _muzzle_timer > 0.0
	if muzzle_light:
		muzzle_light.visible = _muzzle_timer > 0.0

	# Reload input
	if Input.is_action_just_pressed("reload") and not _is_reloading:
		_start_reload()

	# Shooting
	var shooting: bool = Input.is_action_pressed("shoot")
	if shooting and _fire_timer <= 0.0 and not _is_reloading:
		_try_fire_weapon(aim_dir)

	# Grenade throwing
	if Input.is_action_just_pressed("grenade") and _grenade_timer <= 0.0:
		_throw_grenade()

	_update_animation_state(shooting, wants_sprint)
	_apply_procedural_animation(delta)


func _tick_timers(delta: float) -> void:
	_fire_timer = maxf(0.0, _fire_timer - delta)
	_grenade_timer = maxf(0.0, _grenade_timer - delta)
	_throw_anim_timer = maxf(0.0, _throw_anim_timer - delta)
	_hurt_anim_timer = maxf(0.0, _hurt_anim_timer - delta)
	_land_anim_timer = maxf(0.0, _land_anim_timer - delta)
	_invuln_timer = maxf(0.0, _invuln_timer - delta)
	_muzzle_timer = maxf(0.0, _muzzle_timer - delta)
	_coyote_timer = maxf(0.0, _coyote_timer - delta)
	_jump_buffer_timer = maxf(0.0, _jump_buffer_timer - delta)
	_recoil_offset = move_toward(_recoil_offset, 0.0, delta * 36.0)

	if _is_reloading:
		_reload_timer -= delta
		if _reload_timer <= 0.0:
			_is_reloading = false
			if weapon != null:
				_ammo_by_weapon[_weapon_index] = weapon.mag_size
			_update_weapon_hud()


func _handle_weapon_selection() -> void:
	if Input.is_action_just_pressed("switch_weapon") and weapon_arsenal.size() > 1:
		_select_weapon_index((_weapon_index + 1) % weapon_arsenal.size())
		return
	var keys: Array[String] = ["weapon_1", "weapon_2", "weapon_3", "weapon_4", "weapon_5"]
	for i: int in keys.size():
		if i < weapon_arsenal.size() and InputMap.has_action(keys[i]) and Input.is_action_just_pressed(keys[i]):
			_select_weapon_index(i)
			return


func _select_weapon_index(idx: int) -> void:
	if idx == _weapon_index or idx < 0 or idx >= weapon_arsenal.size():
		return
	_weapon_index = idx
	weapon = weapon_arsenal[_weapon_index]
	_is_reloading = false
	_reload_timer = 0.0
	_update_weapon_hud()
	AudioManager.play_sfx("hit")


func _compute_aim_dir(input_x: float, aim_up: bool, hold_down: bool) -> Vector2:
	if _use_mouse_aim:
		var pivot: Vector2 = global_position + Vector2(0.0, -42.0 if is_crouching else -80.0)
		var delta_vec: Vector2 = get_global_mouse_position() - pivot
		if delta_vec.length_squared() > 16.0:
			return delta_vec.normalized()
	var dir := Vector2(input_x, 0.0)
	if aim_up:
		dir.y = -1.0
	elif hold_down and not is_on_floor():
		dir.y = 1.0
	if dir.length_squared() < 0.01:
		dir = Vector2(float(facing), 0.0)
	return dir.normalized()


func _update_animation_state(shooting: bool, sprinting: bool) -> void:
	var next_state: AnimState = AnimState.IDLE
	if _hurt_anim_timer > 0.0:
		next_state = AnimState.HURT
	elif _throw_anim_timer > 0.0:
		next_state = AnimState.THROW_GRENADE
	elif _is_reloading:
		next_state = AnimState.RELOAD
	elif not is_on_floor():
		if shooting:
			next_state = AnimState.SHOOT_JUMP
		elif velocity.y < 0.0:
			next_state = AnimState.JUMP
		else:
			next_state = AnimState.FALL
	elif _land_anim_timer > 0.0:
		next_state = AnimState.LAND
	elif is_crouching:
		next_state = AnimState.CROUCH
	elif absf(velocity.x) > 25.0:
		next_state = AnimState.SPRINT if sprinting else AnimState.RUN
	elif shooting:
		next_state = AnimState.SHOOT
	_set_state(next_state)


func _set_state(new_state: AnimState) -> void:
	if new_state == current_state:
		return
	current_state = new_state
	state_changed.emit(AnimState.keys()[new_state])
	if sprite != null:
		var anim_name: StringName = &"idle"
		match new_state:
			AnimState.RUN, AnimState.SPRINT:
				anim_name = &"run"
			AnimState.JUMP, AnimState.FALL, AnimState.SHOOT_JUMP:
				anim_name = &"jump"
			AnimState.LAND, AnimState.CROUCH:
				anim_name = &"land"
			AnimState.SHOOT, AnimState.THROW_GRENADE:
				anim_name = &"shoot"
			AnimState.RELOAD:
				anim_name = &"reload"
			_:
				anim_name = &"idle"
		if sprite.sprite_frames and sprite.sprite_frames.has_animation(anim_name):
			sprite.play(anim_name)


func _apply_procedural_animation(delta: float) -> void:
	if sprite == null:
		return
	sprite.flip_h = facing < 0
	sprite.modulate.a = 0.45 if (_invuln_timer > 0.0 and int(Time.get_ticks_msec() / 70) % 2 == 0) else 1.0

	var target_scale := Vector2.ONE
	var target_y: float = _base_sprite_y
	var target_rot: float = 0.0

	match current_state:
		AnimState.RUN:
			_run_phase += delta * 14.0
			target_y = _base_sprite_y - absf(sin(_run_phase)) * 6.0
			target_rot = sin(_run_phase) * 0.05 * facing
		AnimState.SPRINT:
			_run_phase += delta * 19.0
			target_y = _base_sprite_y - absf(sin(_run_phase)) * 8.0
			target_rot = 0.11 * facing
		AnimState.CROUCH:
			target_y = -48.0
			target_scale = Vector2(1.06, 0.78)
		AnimState.LAND:
			target_scale = Vector2(1.1, 0.88)
			target_y = _base_sprite_y + 7.0
		AnimState.JUMP, AnimState.SHOOT_JUMP:
			target_scale = Vector2(0.95, 1.06)
			target_rot = -0.06 * facing
		AnimState.FALL:
			target_rot = 0.06 * facing
		AnimState.RELOAD:
			target_rot = -0.08 * facing
		AnimState.HURT:
			target_rot = -0.15 * facing
			sprite.modulate = Color(1.8, 0.8, 0.8, sprite.modulate.a)
		_:
			# Subtle idle breathing motion
			target_y = _base_sprite_y + sin(Time.get_ticks_msec() * 0.004) * 1.8

	if current_state != AnimState.HURT:
		sprite.modulate = Color(1.0, 1.0, 1.0, sprite.modulate.a)

	# Smooth animation blending + recoil kickback
	sprite.position.x = lerpf(sprite.position.x, -facing * _recoil_offset * 0.65, minf(1.0, delta * 22.0))
	sprite.position.y = lerpf(sprite.position.y, target_y, minf(1.0, delta * 18.0))
	sprite.scale = sprite.scale.lerp(target_scale, minf(1.0, delta * 18.0))
	sprite.rotation = lerpf(sprite.rotation, target_rot, minf(1.0, delta * 16.0))


func _spawn_dust_burst() -> void:
	if footstep_fx:
		footstep_fx.emitting = false
		footstep_fx.restart()
		footstep_fx.emitting = true


func _eject_shell_casing() -> void:
	if casing_fx:
		casing_fx.direction = Vector2(-facing * 0.65, -1.0).normalized()
		casing_fx.emitting = false
		casing_fx.restart()
		casing_fx.emitting = true


func equip_weapon(new_weapon: WeaponData) -> void:
	for i: int in weapon_arsenal.size():
		if weapon_arsenal[i].display_name == new_weapon.display_name:
			_weapon_index = i
			weapon = weapon_arsenal[i]
			_ammo_by_weapon[i] = weapon.mag_size
			_is_reloading = false
			_update_weapon_hud()
			return
	weapon_arsenal.append(new_weapon)
	_ammo_by_weapon.append(new_weapon.mag_size)
	_weapon_index = weapon_arsenal.size() - 1
	weapon = new_weapon
	_is_reloading = false
	_update_weapon_hud()


func _update_weapon_hud() -> void:
	if weapon == null:
		return
	var ammo: int = _ammo_by_weapon[_weapon_index] if _weapon_index < _ammo_by_weapon.size() else weapon.mag_size
	GameState.set_weapon("%s [%d/%d]" % [weapon.display_name, _weapon_index + 1, weapon_arsenal.size()])
	GameState.set_ammo(ammo, weapon.mag_size, _is_reloading)


func _start_reload() -> void:
	if weapon == null or _is_reloading:
		return
	if _ammo_by_weapon[_weapon_index] >= weapon.mag_size:
		return
	_is_reloading = true
	_reload_timer = weapon.reload_time
	_update_weapon_hud()
	AudioManager.play_sfx("hit")


func _set_crouch(active: bool) -> void:
	if active == is_crouching:
		return
	is_crouching = active
	if collider and collider.shape is RectangleShape2D:
		var rect := collider.shape as RectangleShape2D
		var target_h: float = _crouch_height if is_crouching else _stand_height
		rect.size.y = target_h
		collider.position.y = -target_h * 0.5


func _try_fire_weapon(aim_dir: Vector2) -> void:
	if bullet_scene == null or weapon == null:
		return
	if _ammo_by_weapon[_weapon_index] <= 0:
		_start_reload()
		return

	_ammo_by_weapon[_weapon_index] -= 1
	_fire_timer = weapon.fire_interval
	_muzzle_timer = 0.065
	_recoil_offset = weapon.recoil_strength

	var base_angle: float = aim_dir.angle()
	var half: float = float(weapon.pellets - 1) * 0.5
	for i: int in weapon.pellets:
		var angle: float = base_angle + (float(i) - half) * weapon.spread_radians
		var bullet := bullet_scene.instantiate() as Bullet
		get_tree().current_scene.add_child(bullet)
		bullet.global_position = muzzle.global_position if muzzle else global_position
		bullet.configure(Vector2.from_angle(angle), weapon.bullet_speed, weapon.damage, weapon.bullet_color, false)

	if weapon.eject_casing:
		_eject_shell_casing()

	_update_weapon_hud()
	AudioManager.play_sfx("shoot")
	fired.emit(aim_dir)

	if _ammo_by_weapon[_weapon_index] <= 0:
		_start_reload()


func _throw_grenade() -> void:
	if grenade_scene == null or not GameState.use_grenade():
		return
	_grenade_timer = 0.55
	_throw_anim_timer = 0.25
	var g := grenade_scene.instantiate() as Grenade
	get_tree().current_scene.add_child(g)
	g.global_position = global_position + Vector2(facing * 24.0, -72.0)
	g.configure(Vector2(facing * 450.0, -520.0))
	AudioManager.play_sfx("jump")


func take_damage(amount: int = 1) -> void:
	if _invuln_timer > 0.0 or GameState.is_ended:
		return
	_invuln_timer = 1.6
	_hurt_anim_timer = 0.22
	AudioManager.play_sfx("hurt")
	var respawn_needed: bool = GameState.damage_player(amount)
	damaged.emit(GameState.health)
	if respawn_needed and not GameState.is_ended:
		global_position = GameState.respawn_position
		velocity = Vector2.ZERO
		if weapon != null:
			_ammo_by_weapon[_weapon_index] = weapon.mag_size
			_is_reloading = false
			_update_weapon_hud()
