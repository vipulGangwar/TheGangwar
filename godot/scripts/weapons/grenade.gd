class_name Grenade
extends Area2D
## Parabolic thrown grenade that explodes on impact or fuse expiration, dealing splash damage.

@export var blast_radius: float = 128.0
@export var damage: int = 6
@export var gravity_force: float = 1280.0
@export var fuse_time: float = 1.8

var velocity: Vector2 = Vector2.ZERO
var _elapsed: float = 0.0
var _exploded: bool = false


func configure(initial_velocity: Vector2) -> void:
	velocity = initial_velocity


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

	# Splash damage to all enemies and destructible props within blast radius
	for node: Node in get_tree().get_nodes_in_group("enemies"):
		if node is Node2D and node.global_position.distance_to(global_position) <= blast_radius:
			if node.has_method("take_damage"):
				node.take_damage(damage)

	var parent := get_tree().current_scene
	if parent and parent.has_method("add_shake"):
		parent.add_shake(12.0)

	queue_free()
