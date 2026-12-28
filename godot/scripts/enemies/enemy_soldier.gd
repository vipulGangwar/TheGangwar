class_name EnemySoldier
extends EnemyBase
## Patrol AI soldier that engages the player within detection range and fires horizontally.

@export var patrol_speed: float = 95.0
@export var patrol_distance: float = 130.0
@export var fire_interval: float = 1.65
@export var gravity_scale: float = 1750.0

var _spawn_x: float = 0.0
var _patrol_dir: int = -1
var _fire_timer: float = 0.9
var _walk_phase: float = 0.0

@onready var sprite: Sprite2D = $Sprite2D
@onready var muzzle: Marker2D = $Muzzle


func _ready() -> void:
	super._ready()
	_spawn_x = global_position.x


func _physics_process(delta: float) -> void:
	_update_hurt_flash(delta, sprite)
	_fire_timer = max(0.0, _fire_timer - delta)

	if not is_on_floor():
		velocity.y += gravity_scale * delta

	var player := _get_player()
	var engaged: bool = false
	if player != null:
		var dist: float = global_position.distance_to(player.global_position)
		if dist <= detection_range:
			engaged = true
			_patrol_dir = 1 if player.global_position.x >= global_position.x else -1

	if engaged:
		velocity.x = 0.0
		if _fire_timer <= 0.0 and player != null:
			_fire_timer = fire_interval
			var origin: Vector2 = muzzle.global_position if muzzle else global_position + Vector2(_patrol_dir * 38.0, -78.0)
			_fire_enemy_bullet(origin, Vector2(float(_patrol_dir), 0.0), 430.0, Color(1.0, 0.35, 0.28))
	else:
		velocity.x = float(_patrol_dir) * patrol_speed
		if global_position.x < _spawn_x - patrol_distance:
			_patrol_dir = 1
		elif global_position.x > _spawn_x + patrol_distance:
			_patrol_dir = -1

	move_and_slide()

	if sprite:
		# Source sprite faces left by default
		sprite.flip_h = _patrol_dir > 0
		if absf(velocity.x) > 10.0:
			_walk_phase += delta * 10.0
			sprite.position.y = -66.0 + absf(sin(_walk_phase)) * -4.0
		else:
			sprite.position.y = -66.0
	if muzzle:
		muzzle.position = Vector2(_patrol_dir * 42.0, -78.0)
