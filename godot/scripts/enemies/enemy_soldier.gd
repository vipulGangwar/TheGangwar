class_name EnemySoldier
extends EnemyBase
## Intelligent military soldier AI with real AnimatedSprite2D poses:
## Patrol -> Burst Fire -> Cover Crouch -> Reload -> Hit React stagger.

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

@onready var sprite: AnimatedSprite2D = $Sprite2D
@onready var muzzle: Marker2D = $Muzzle


func _ready() -> void:
	super._ready()
	_spawn_x = global_position.x
	_shots_left = burst_size


func take_damage(amount: int = 1) -> void:
	super.take_damage(amount)
	if hp > 0:
		_play_pose(&"hurt")
		if ai_state == AIState.BURST:
			ai_state = AIState.COVER
			_state_timer = 0.55


func _play_pose(anim_name: StringName) -> void:
	if sprite and sprite.sprite_frames and sprite.sprite_frames.has_animation(anim_name):
		if sprite.animation != anim_name:
			sprite.play(anim_name)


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
				_state_timer = 0.38

		AIState.BURST:
			velocity.x = 0.0
			if not player_in_range:
				ai_state = AIState.PATROL
			elif _state_timer <= 0.0 and player != null:
				var origin: Vector2 = muzzle.global_position if muzzle else global_position + Vector2(_patrol_dir * 46.0, -86.0)
				var aim: Vector2 = ((player.global_position + Vector2(0.0, -68.0)) - origin).normalized()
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
		# Enemy soldier sheet faces left by default
		sprite.flip_h = _patrol_dir > 0
		if _hurt_timer > 0.0:
			_play_pose(&"hurt")
		elif ai_state == AIState.COVER:
			_play_pose(&"aim")
			sprite.scale.y = 0.78
			sprite.position.y = -58.0
		elif ai_state == AIState.RELOAD:
			_play_pose(&"reload")
			sprite.scale.y = 1.0
			sprite.position.y = -76.0
		elif ai_state == AIState.BURST:
			_play_pose(&"shoot" if _state_timer > 0.1 else &"aim")
			sprite.scale.y = 1.0
			sprite.position.y = -76.0
		else:
			_play_pose(&"patrol" if absf(velocity.x) > 10.0 else &"idle")
			sprite.scale.y = 1.0
			if absf(velocity.x) > 10.0:
				_walk_phase += delta * 10.0
				sprite.position.y = -76.0 + absf(sin(_walk_phase)) * -4.0
			else:
				sprite.position.y = -76.0
	if muzzle:
		muzzle.position = Vector2(_patrol_dir * 46.0, -56.0 if ai_state == AIState.COVER else -86.0)
