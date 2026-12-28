class_name EnemyRobot
extends EnemyBase
## Heavy armored combat robot marching toward the player and firing twin plasma shots.

@export var move_speed: float = 68.0
@export var fire_interval: float = 1.85
@export var gravity_scale: float = 1750.0

var _facing: int = -1
var _fire_timer: float = 1.1
var _walk_phase: float = 0.0

@onready var sprite: Sprite2D = $Sprite2D
@onready var muzzle: Marker2D = $Muzzle


func _ready() -> void:
	max_hp = 10
	score_value = 400
	super._ready()


func _physics_process(delta: float) -> void:
	_update_hurt_flash(delta, sprite)
	_fire_timer = max(0.0, _fire_timer - delta)

	if not is_on_floor():
		velocity.y += gravity_scale * delta

	var player := _get_player()
	if player != null and global_position.distance_to(player.global_position) <= detection_range:
		var dx: float = player.global_position.x - global_position.x
		_facing = 1 if dx >= 0.0 else -1
		velocity.x = float(_facing) * move_speed if absf(dx) > 210.0 else 0.0

		if _fire_timer <= 0.0:
			_fire_timer = fire_interval
			var origin: Vector2 = muzzle.global_position if muzzle else global_position + Vector2(_facing * 64.0, -78.0)
			_fire_enemy_bullet(origin, Vector2(float(_facing), -0.06).normalized(), 470.0, Color(1.0, 0.42, 0.16))
			_fire_enemy_bullet(origin, Vector2(float(_facing), 0.06).normalized(), 470.0, Color(1.0, 0.42, 0.16))
	else:
		velocity.x = 0.0

	move_and_slide()

	if sprite:
		sprite.flip_h = _facing > 0
		if absf(velocity.x) > 5.0:
			_walk_phase += delta * 6.5
			sprite.position.y = -80.0 + absf(sin(_walk_phase)) * -5.0
		else:
			sprite.position.y = -80.0
	if muzzle:
		muzzle.position = Vector2(_facing * 66.0, -84.0)
