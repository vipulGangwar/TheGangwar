class_name EnemyHeavySoldier
extends EnemyBase
## Armored Heavy Soldier: higher HP, slow advance, heavy cannon bursts & parabolic enemy grenades.

@export var move_speed: float = 54.0
@export var fire_interval: float = 1.9
@export var grenade_interval: float = 4.2
@export var grenade_scene: PackedScene
@export var gravity_scale: float = 1750.0

var _facing: int = -1
var _fire_timer: float = 1.1
var _grenade_timer: float = 2.6
var _walk_phase: float = 0.0

@onready var sprite: Sprite2D = $Sprite2D
@onready var muzzle: Marker2D = $Muzzle


func _ready() -> void:
	max_hp = 8
	score_value = 350
	super._ready()


func _physics_process(delta: float) -> void:
	_update_hurt_flash(delta, sprite)
	_fire_timer = maxf(0.0, _fire_timer - delta)
	_grenade_timer = maxf(0.0, _grenade_timer - delta)

	if not is_on_floor():
		velocity.y += gravity_scale * delta

	var player := _get_player()
	if player != null and global_position.distance_to(player.global_position) <= detection_range:
		var dx: float = player.global_position.x - global_position.x
		_facing = 1 if dx >= 0.0 else -1
		velocity.x = float(_facing) * move_speed if absf(dx) > 260.0 else 0.0

		if _fire_timer <= 0.0:
			_fire_timer = fire_interval
			var origin: Vector2 = muzzle.global_position if muzzle else global_position + Vector2(_facing * 48.0, -82.0)
			for k: int in [-1, 0, 1]:
				_fire_enemy_bullet(origin, Vector2(float(_facing), float(k) * 0.08).normalized(), 470.0, Color(1.0, 0.56, 0.16))

		if _grenade_timer <= 0.0 and grenade_scene != null and absf(dx) < 560.0:
			_grenade_timer = grenade_interval
			var g := grenade_scene.instantiate() as Grenade
			get_tree().current_scene.add_child(g)
			g.global_position = global_position + Vector2(_facing * 24.0, -88.0)
			g.configure(Vector2(clampf(dx * 0.9, -460.0, 460.0), -460.0), true)
			AudioManager.play_sfx("jump")
	else:
		velocity.x = 0.0

	move_and_slide()

	if sprite:
		sprite.flip_h = _facing > 0
		if absf(velocity.x) > 8.0:
			_walk_phase += delta * 6.5
			sprite.position.y = -76.0 + absf(sin(_walk_phase)) * -4.0
		else:
			sprite.position.y = -76.0
	if muzzle:
		muzzle.position = Vector2(_facing * 48.0, -82.0)
