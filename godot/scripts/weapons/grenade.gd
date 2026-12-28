class_name Grenade
extends Area2D
## Parabolic thrown grenade with bounce/fuse, explosion VFX, and splash damage to enemies & destructibles.

@export var blast_radius: float = 148.0
@export var damage: int = 6
@export var gravity_force: float = 1280.0
@export var fuse_time: float = 1.8
@export var is_enemy_grenade: bool = false

var velocity: Vector2 = Vector2.ZERO
var _elapsed: float = 0.0
var _exploded: bool = false


func configure(initial_velocity: Vector2, from_enemy: bool = false) -> void:
	velocity = initial_velocity
	is_enemy_grenade = from_enemy
	if from_enemy:
		collision_layer = 1 << 4
		collision_mask = (1 << 0) | (1 << 1)
	else:
		collision_layer = 1 << 3
		collision_mask = (1 << 0) | (1 << 2) | (1 << 5)


func _ready() -> void:
	body_entered.connect(_on_body_entered)


func _physics_process(delta: float) -> void:
	if _exploded:
		return
	velocity.y += gravity_force * delta
	global_position += velocity * delta
	rotation += delta * 10.0
	_elapsed += delta
	if _elapsed >= fuse_time or global_position.y >= 610.0:
		_explode()


func _on_body_entered(_body: Node) -> void:
	_explode()


func _explode() -> void:
	if _exploded:
		return
	_exploded = true
	AudioManager.play_sfx("explosion")
	FxPool.spawn_explosion(global_position, 1.25)

	if is_enemy_grenade:
		var player := get_tree().get_first_node_in_group("player") as Node2D
		if player and player.global_position.distance_to(global_position) <= blast_radius * 0.85:
			if player.has_method("take_damage"):
				player.take_damage(1)
	else:
		for node: Node in get_tree().get_nodes_in_group("enemies"):
			if node is Node2D and node.global_position.distance_to(global_position) <= blast_radius:
				if node.has_method("take_damage"):
					node.take_damage(damage)
		for prop: Node in get_tree().get_nodes_in_group("destructible"):
			if prop is Node2D and prop.global_position.distance_to(global_position) <= blast_radius:
				if prop.has_method("take_damage"):
					prop.take_damage(damage)

	var parent := get_tree().current_scene
	if parent and parent.has_method("add_shake"):
		parent.add_shake(13.0)

	queue_free()
