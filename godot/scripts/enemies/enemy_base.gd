class_name EnemyBase
extends CharacterBody2D
## Shared enemy health, hurt flash, explosion VFX, and score reward logic.

signal died(score_value: int, world_pos: Vector2)

@export var max_hp: int = 3
@export var score_value: int = 150
@export var bullet_scene: PackedScene
@export var detection_range: float = 700.0

var hp: int = 3
var _hurt_timer: float = 0.0
var _player_ref: Node2D


func _ready() -> void:
	hp = max_hp
	add_to_group("enemies")
	_player_ref = get_tree().get_first_node_in_group("player") as Node2D


func _update_hurt_flash(delta: float, sprite: CanvasItem) -> void:
	if _hurt_timer > 0.0:
		_hurt_timer = maxf(0.0, _hurt_timer - delta)
		if sprite:
			sprite.modulate = Color(2.1, 1.35, 1.25, 1.0)
	elif sprite:
		sprite.modulate = Color(1.0, 1.0, 1.0, 1.0)


func _get_player() -> Node2D:
	if _player_ref == null or not is_instance_valid(_player_ref):
		_player_ref = get_tree().get_first_node_in_group("player") as Node2D
	return _player_ref


func _fire_enemy_bullet(origin: Vector2, dir: Vector2, speed: float = 440.0, color: Color = Color(1.0, 0.3, 0.25)) -> void:
	if bullet_scene == null:
		return
	var b := bullet_scene.instantiate() as Bullet
	get_tree().current_scene.add_child(b)
	b.global_position = origin
	b.configure(dir, speed, 1, color, true)
	AudioManager.play_sfx("enemy_shoot")


func take_damage(amount: int = 1) -> void:
	hp -= amount
	_hurt_timer = 0.1
	AudioManager.play_sfx("hit")
	if hp <= 0:
		_die()


func _die() -> void:
	AudioManager.play_sfx("explosion")
	FxPool.spawn_explosion(global_position + Vector2(0.0, -48.0), 0.95)
	GameState.add_score(score_value)
	died.emit(score_value, global_position)
	queue_free()
