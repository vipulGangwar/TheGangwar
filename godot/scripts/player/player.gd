class_name Player
extends CharacterBody2D
## Modular 2D run-and-gun player controller with 8-way aim, jump, crouch, weapon switching, grenades & respawn.

signal damaged(current_hp: int)
signal fired(direction: Vector2)

@export var move_speed: float = 330.0
@export var jump_velocity: float = -670.0
@export var gravity_scale: float = 1750.0
@export var bullet_scene: PackedScene
@export var grenade_scene: PackedScene
@export var weapon: WeaponData
@export var weapon_arsenal: Array[WeaponData] = []

var facing: int = 1
var is_crouching: bool = false
var _weapon_index: int = 0
var _fire_timer: float = 0.0
var _grenade_timer: float = 0.0
var _invuln_timer: float = 1.2
var _run_phase: float = 0.0
var _muzzle_timer: float = 0.0

@onready var sprite: Sprite2D = $Sprite2D
@onready var collider: CollisionShape2D = $CollisionShape2D
@onready var muzzle: Marker2D = $Muzzle
@onready var muzzle_flash: Polygon2D = $Muzzle/Flash

var _stand_height: float = 118.0
var _crouch_height: float = 76.0


func _ready() -> void:
	add_to_group("player")
	if weapon_arsenal.is_empty():
		if weapon == null:
			weapon = WeaponData.new()
		weapon_arsenal.append(weapon)
	else:
		weapon = weapon_arsenal[0]
	_update_weapon_hud()
	if muzzle_flash:
		muzzle_flash.visible = false
	if collider and collider.shape is RectangleShape2D:
		_stand_height = (collider.shape as RectangleShape2D).size.y


func _physics_process(delta: float) -> void:
	if GameState.is_ended:
		return

	_fire_timer = max(0.0, _fire_timer - delta)
	_grenade_timer = max(0.0, _grenade_timer - delta)
	_invuln_timer = max(0.0, _invuln_timer - delta)
	_muzzle_timer = max(0.0, _muzzle_timer - delta)

	if muzzle_flash:
		muzzle_flash.visible = _muzzle_timer > 0.0

	if sprite:
		sprite.modulate.a = 0.45 if (_invuln_timer > 0.0 and int(Time.get_ticks_msec() / 70) % 2 == 0) else 1.0

	if Input.is_action_just_pressed("switch_weapon") and weapon_arsenal.size() > 1:
		_weapon_index = (_weapon_index + 1) % weapon_arsenal.size()
		weapon = weapon_arsenal[_weapon_index]
		_update_weapon_hud()
		AudioManager.play_sfx("hit")

	var input_x: float = Input.get_axis("move_left", "move_right")
	var aim_up: bool = Input.is_action_pressed("aim_up")
	var hold_down: bool = Input.is_action_pressed("crouch")

	if input_x != 0.0:
		facing = 1 if input_x > 0.0 else -1

	_set_crouch(is_on_floor() and hold_down)

	var speed_mul: float = 0.35 if is_crouching else 1.0
	velocity.x = input_x * move_speed * speed_mul

	if not is_on_floor():
		velocity.y += gravity_scale * delta
	elif Input.is_action_just_pressed("jump"):
		velocity.y = jump_velocity
		AudioManager.play_sfx("jump")

	move_and_slide()

	if sprite:
		sprite.flip_h = facing < 0
		if is_on_floor() and absf(velocity.x) > 15.0:
			_run_phase += delta * 14.0
			sprite.position.y = -68.0 + absf(sin(_run_phase)) * -5.0
			sprite.rotation = sin(_run_phase) * 0.04 * facing
		elif is_crouching:
			sprite.position.y = -48.0
			sprite.scale.y = 0.78
			sprite.rotation = 0.0
		else:
			sprite.position.y = -68.0
			sprite.scale.y = 1.0
			sprite.rotation = clampf(velocity.y * 0.00025, -0.1, 0.1) * facing
		if not is_crouching:
			sprite.scale.y = 1.0

	var aim_dir := Vector2(input_x, 0.0)
	if aim_up:
		aim_dir.y = -1.0
	elif hold_down and not is_on_floor():
		aim_dir.y = 1.0
	if aim_dir.length_squared() < 0.01:
		aim_dir = Vector2(float(facing), 0.0)
	aim_dir = aim_dir.normalized()

	if muzzle:
		var base_y: float = -42.0 if is_crouching else -80.0
		muzzle.position = Vector2(facing * 36.0, base_y) + aim_dir * 24.0
		muzzle.rotation = aim_dir.angle()

	if Input.is_action_pressed("shoot") and _fire_timer <= 0.0:
		_fire_weapon(aim_dir)

	if Input.is_action_just_pressed("grenade") and _grenade_timer <= 0.0:
		_throw_grenade()


func equip_weapon(new_weapon: WeaponData) -> void:
	for i: int in weapon_arsenal.size():
		if weapon_arsenal[i].display_name == new_weapon.display_name:
			_weapon_index = i
			weapon = weapon_arsenal[i]
			_update_weapon_hud()
			return
	weapon_arsenal.append(new_weapon)
	_weapon_index = weapon_arsenal.size() - 1
	weapon = new_weapon
	_update_weapon_hud()


func _update_weapon_hud() -> void:
	if weapon:
		GameState.set_weapon("%s [%d/%d]" % [weapon.display_name, _weapon_index + 1, weapon_arsenal.size()])


func _set_crouch(active: bool) -> void:
	if active == is_crouching:
		return
	is_crouching = active
	if collider and collider.shape is RectangleShape2D:
		var rect := collider.shape as RectangleShape2D
		var target_h: float = _crouch_height if is_crouching else _stand_height
		rect.size.y = target_h
		collider.position.y = -target_h * 0.5


func _fire_weapon(aim_dir: Vector2) -> void:
	if bullet_scene == null or weapon == null:
		return
	_fire_timer = weapon.fire_interval
	_muzzle_timer = 0.07

	var base_angle: float = aim_dir.angle()
	var half: float = float(weapon.pellets - 1) * 0.5
	for i: int in weapon.pellets:
		var angle: float = base_angle + (float(i) - half) * weapon.spread_radians
		var bullet := bullet_scene.instantiate() as Bullet
		get_tree().current_scene.add_child(bullet)
		bullet.global_position = muzzle.global_position if muzzle else global_position
		bullet.configure(Vector2.from_angle(angle), weapon.bullet_speed, weapon.damage, weapon.bullet_color, false)

	AudioManager.play_sfx("shoot")
	fired.emit(aim_dir)


func _throw_grenade() -> void:
	if grenade_scene == null or not GameState.use_grenade():
		return
	_grenade_timer = 0.55
	var g := grenade_scene.instantiate() as Grenade
	get_tree().current_scene.add_child(g)
	g.global_position = global_position + Vector2(facing * 24.0, -72.0)
	g.configure(Vector2(facing * 440.0, -520.0))
	AudioManager.play_sfx("jump")


func take_damage(amount: int = 1) -> void:
	if _invuln_timer > 0.0 or GameState.is_ended:
		return
	_invuln_timer = 1.6
	AudioManager.play_sfx("hurt")
	var respawn_needed: bool = GameState.damage_player(amount)
	damaged.emit(GameState.health)
	if respawn_needed and not GameState.is_ended:
		global_position = GameState.respawn_position
		velocity = Vector2.ZERO
