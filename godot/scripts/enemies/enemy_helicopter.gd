class_name EnemyHelicopter
extends EnemyBase
## Hovering attack helicopter gunship that sweeps overhead and fires angled bursts.

@export var sweep_width: float = 190.0
@export var fire_interval: float = 1.65

var _anchor: Vector2 = Vector2.ZERO
var _time: float = 0.0
var _fire_timer: float = 1.2
var _facing: int = -1

@onready var sprite: Sprite2D = $Sprite2D
@onready var muzzle: Marker2D = $Muzzle


func _ready() -> void:
	max_hp = 8
	score_value = 450
	super._ready()
	_anchor = global_position


func _physics_process(delta: float) -> void:
	_update_hurt_flash(delta, sprite)
	_time += delta
	_fire_timer = max(0.0, _fire_timer - delta)

	global_position.x = _anchor.x + sin(_time * 1.1) * sweep_width
	global_position.y = _anchor.y + sin(_time * 2.4) * 26.0

	var player := _get_player()
	if player == null:
		return

	var to_player: Vector2 = (player.global_position + Vector2(0.0, -56.0)) - global_position
	if to_player.length() > detection_range + 160.0:
		return

	_facing = 1 if to_player.x >= 0.0 else -1
	if sprite:
		sprite.flip_h = _facing > 0
	if muzzle:
		muzzle.position = Vector2(_facing * 92.0, 22.0)

	if _fire_timer <= 0.0:
		_fire_timer = fire_interval
		var origin: Vector2 = muzzle.global_position if muzzle else global_position + Vector2(_facing * 92.0, 22.0)
		_fire_enemy_bullet(origin, to_player.normalized(), 480.0, Color(1.0, 0.85, 0.25))
