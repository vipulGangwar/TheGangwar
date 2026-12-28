class_name BossColossus
extends EnemyBase
## Multi-phase giant boss mech: Iron Colossus.
## Includes slow-motion boss intro, destructible armor milestone explosions, dynamic Boss HP bar & Victory trigger.

@export var boss_title: String = "IRON COLOSSUS"
@export var arena_trigger_distance: float = 940.0

var _activated: bool = false
var _phase: int = 1
var _time: float = 0.0
var _anchor_x: float = 0.0
var _cannon_timer: float = 1.4
var _missile_timer: float = 2.6
var _armor_pod_broken: bool = false

@onready var sprite: Sprite2D = $Sprite2D
@onready var muzzle: Marker2D = $Muzzle


func _ready() -> void:
	max_hp = 95
	score_value = 5000
	super._ready()
	_anchor_x = global_position.x


func _activate_boss() -> void:
	if _activated:
		return
	_activated = true
	GameState.set_boss_state(true, boss_title, hp, max_hp)
	GameState.set_objective("DEFEAT %s!" % boss_title)
	AudioManager.play_music("res://assets/audio/music_boss.ogg")

	# Dramatic brief slow-motion intro (real-time timer unaffected by time_scale)
	Engine.time_scale = 0.35
	var parent := get_tree().current_scene
	if parent and parent.has_method("add_shake"):
		parent.add_shake(14.0)
	get_tree().create_timer(0.7, true, false, true).timeout.connect(func() -> void:
		Engine.time_scale = 1.0
	)


func _physics_process(delta: float) -> void:
	_update_hurt_flash(delta, sprite)
	var player := _get_player()
	if player == null or GameState.is_ended:
		return

	if not _activated:
		if global_position.distance_to(player.global_position) <= arena_trigger_distance:
			_activate_boss()
		return

	_time += delta
	if hp <= int(max_hp * 0.68) and not _armor_pod_broken:
		_armor_pod_broken = true
		FxPool.spawn_explosion(global_position + Vector2(-42.0, -210.0), 1.4)
		AudioManager.play_sfx("explosion")
		GameState.add_score(750)

	if hp <= max_hp / 2 and _phase == 1:
		_phase = 2
		AudioManager.play_sfx("explosion")
		FxPool.spawn_explosion(global_position + Vector2(0.0, -140.0), 1.8)
		var parent := get_tree().current_scene
		if parent and parent.has_method("add_shake"):
			parent.add_shake(18.0)

	var sway: float = 68.0 if _phase == 2 else 32.0
	var speed: float = 2.6 if _phase == 2 else 1.4
	global_position.x = _anchor_x + sin(_time * speed) * sway

	_cannon_timer = maxf(0.0, _cannon_timer - delta)
	_missile_timer = maxf(0.0, _missile_timer - delta)

	if _cannon_timer <= 0.0:
		_cannon_timer = 0.92 if _phase == 2 else 1.48
		var origin: Vector2 = muzzle.global_position if muzzle else global_position + Vector2(-120.0, -135.0)
		var base_dir: Vector2 = ((player.global_position + Vector2(0.0, -56.0)) - origin).normalized()
		var base_angle: float = base_dir.angle()
		var count: int = 5 if _phase == 2 else 3
		var half: float = float(count - 1) * 0.5
		for i: int in count:
			var a: float = base_angle + (float(i) - half) * 0.16
			_fire_enemy_bullet(origin, Vector2.from_angle(a), 520.0 if _phase == 2 else 440.0, Color(1.0, 0.34, 0.22))

	if _missile_timer <= 0.0:
		_missile_timer = 1.9 if _phase == 2 else 3.0
		var top_origin: Vector2 = global_position + Vector2(0.0, -250.0)
		for k: int in [-1, 1]:
			var dir := Vector2(-0.75, 0.45 + float(k) * 0.18).normalized()
			_fire_enemy_bullet(top_origin, dir, 410.0, Color(1.0, 0.82, 0.22))


func take_damage(amount: int = 1) -> void:
	if not _activated:
		_activate_boss()
	hp -= amount
	_hurt_timer = 0.07
	AudioManager.play_sfx("hit")
	GameState.update_boss_hp(hp)
	if hp <= 0:
		_die()


func _die() -> void:
	Engine.time_scale = 1.0
	AudioManager.play_sfx("explosion")
	FxPool.spawn_explosion(global_position + Vector2(0.0, -120.0), 2.0)
	GameState.add_score(score_value)
	GameState.set_boss_state(false, "", 0, max_hp)
	var parent := get_tree().current_scene
	if parent and parent.has_method("add_shake"):
		parent.add_shake(22.0)
	GameState.trigger_victory()
	queue_free()
