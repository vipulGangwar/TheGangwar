class_name EnemySoldier
extends EnemyBase
## Intelligent military soldier AI: Patrol -> Detect -> Burst Fire -> Reload -> Brief Cover Crouch -> Hit React.

enum AIState { PATROL, BURST, RELOAD, COVER }

@export var patrol_speed: float = 95.0
@export var patrol_distance: float = 135.0
@export var burst_size: int = 3
@export var shot_interval: float = 0.22
@export var reload_duration: float = 1.45
@export var gravity_scale: float = 1750.0

var ai_state: AIState = AIState.PATROL
var _spawn_x: float = 0.0
var _patrol_dir: int = -1
var _state_timer: float = 0.0
var _shots_left: int = 3
var _walk_phase: float = 0.0

@onready var sprite: Sprite2D = $Sprite2D
@onready var muzzle: Marker2D = $Muzzle


func _ready() -> void:
	super._ready()
	_spawn_x = global_position.x
	_shots_left = burst_size


func take_damage(amount: int = 1) -> void:
	super.take_damage(amount)
	if hp > 0 and ai_state == AIState.BURST:
		# Briefly duck into cover when hit
		ai_state = AIState.COVER
		_state_timer = 0.55


func _physics_process(delta: float) -> void:
	_update_hurt_flash(delta, sprite)
	_state_timer = maxf(0.0, _state_timer - delta)

	if not is_on_floor():
		velocity.y += gravity_scale * delta

	var player := _get_player()
	var player_in_range: bool = player != null and global_position.distance_to(player.global_position) <= detection_range

	if player_in_range and player != null:
		_patrol_dir = 1 if player.global_position.x >= global_position.x else -1

	match ai_state:
		AIState.PATROL:
			velocity.x = float(_patrol_dir) * patrol_speed
			if global_position.x < _spawn_x - patrol_distance:
				_patrol_dir = 1
			elif global_position.x > _spawn_x + patrol_distance:
				_patrol_dir = -1
			if player_in_range:
				ai_state = AIState.BURST
				_shots_left = burst_size
				_state_timer = 0.4

		AIState.BURST:
			velocity.x = 0.0
			if not player_in_range:
				ai_state = AIState.PATROL
			elif _state_timer <= 0.0 and player != null:
				var origin: Vector2 = muzzle.global_position if muzzle else global_position + Vector2(_patrol_dir * 42.0, -78.0)
				var aim: Vector2 = ((player.global_position + Vector2(0.0, -64.0)) - origin).normalized()
				aim.y = clampf(aim.y, -0.35, 0.35)
				_fire_enemy_bullet(origin, aim.normalized(), 450.0, Color(1.0, 0.35, 0.28))
				_shots_left -= 1
				_state_timer = shot_interval
				if _shots_left <= 0:
					ai_state = AIState.COVER
					_state_timer = 0.7

		AIState.COVER:
			velocity.x = 0.0
			if _state_timer <= 0.0:
				ai_state = AIState.RELOAD
				_state_timer = reload_duration

		AIState.RELOAD:
			velocity.x = 0.0
			if _state_timer <= 0.0:
				ai_state = AIState.BURST if player_in_range else AIState.PATROL
				_shots_left = burst_size
				_state_timer = 0.3

	move_and_slide()

	if sprite:
		sprite.flip_h = _patrol_dir > 0
		if ai_state == AIState.COVER:
			sprite.scale.y = 0.76
			sprite.position.y = -48.0
		elif absf(velocity.x) > 10.0:
			sprite.scale.y = 1.0
			_walk_phase += delta * 10.0
			sprite.position.y = -66.0 + absf(sin(_walk_phase)) * -4.0
		else:
			sprite.scale.y = 1.0
			sprite.position.y = -66.0
	if muzzle:
		muzzle.position = Vector2(_patrol_dir * 42.0, -54.0 if ai_state == AIState.COVER else -78.0)
