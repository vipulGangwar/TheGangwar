class_name EnemyTurret
extends EnemyBase
## Armored stationary defense turret that tracks the player and fires aimed bursts.

@export var fire_interval: float = 1.45

var _fire_timer: float = 1.0
var _facing: int = -1

@onready var sprite: Sprite2D = $Sprite2D
@onready var muzzle: Marker2D = $Muzzle


func _ready() -> void:
	max_hp = 6
	score_value = 300
	super._ready()


func _physics_process(delta: float) -> void:
	_update_hurt_flash(delta, sprite)
	_fire_timer = max(0.0, _fire_timer - delta)

	var player := _get_player()
	if player == null:
		return

	var to_player: Vector2 = (player.global_position + Vector2(0.0, -64.0)) - (global_position + Vector2(0.0, -62.0))
	if to_player.length() > detection_range:
		return

	_facing = 1 if to_player.x >= 0.0 else -1
	if sprite:
		# Source turret sprite faces left
		sprite.flip_h = _facing > 0
	if muzzle:
		muzzle.position = Vector2(_facing * 72.0, -68.0)

	if _fire_timer <= 0.0:
		_fire_timer = fire_interval
		var origin: Vector2 = muzzle.global_position if muzzle else global_position + Vector2(_facing * 72.0, -68.0)
		_fire_enemy_bullet(origin, to_player.normalized(), 460.0, Color(1.0, 0.78, 0.2))
