class_name ExplosiveBarrel
extends StaticBody2D
## Chain-reaction explosive fuel barrel damaging nearby enemies, props & player.

@export var max_hp: int = 2
@export var blast_radius: float = 175.0
@export var blast_damage: int = 8
@export var score_value: int = 120

var hp: int = 2
var _exploded: bool = false
@onready var _visual: Polygon2D = $Body


func _ready() -> void:
	hp = max_hp
	add_to_group("destructible")


func take_damage(amount: int = 1) -> void:
	if _exploded:
		return
	hp -= amount
	if _visual:
		_visual.color = Color(1.0, 0.92, 0.55)
		get_tree().create_timer(0.07).timeout.connect(func() -> void:
			if is_instance_valid(_visual):
				_visual.color = Color(0.84, 0.2, 0.16)
		)
	if hp <= 0:
		_explode()


func _explode() -> void:
	if _exploded:
		return
	_exploded = true
	AudioManager.play_sfx("explosion")
	FxPool.spawn_explosion(global_position + Vector2(0.0, -32.0), 1.45)
	GameState.add_score(score_value)

	for enemy: Node in get_tree().get_nodes_in_group("enemies"):
		if enemy is Node2D and enemy.global_position.distance_to(global_position) <= blast_radius:
			if enemy.has_method("take_damage"):
				enemy.take_damage(blast_damage)

	for prop: Node in get_tree().get_nodes_in_group("destructible"):
		if prop != self and prop is Node2D and prop.global_position.distance_to(global_position) <= blast_radius:
			if prop.has_method("take_damage"):
				prop.take_damage(blast_damage)

	var player := get_tree().get_first_node_in_group("player") as Node2D
	if player and player.global_position.distance_to(global_position) <= blast_radius * 0.65:
		if player.has_method("take_damage"):
			player.take_damage(1)

	var parent := get_tree().current_scene
	if parent and parent.has_method("add_shake"):
		parent.add_shake(15.0)
	queue_free()
