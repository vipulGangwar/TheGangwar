class_name DestructibleBridge
extends StaticBody2D
## Wooden jungle bridge section that cracks and collapses when damaged by gunfire/explosions.

@export var max_hp: int = 8

var hp: int = 8
@onready var _visual: Polygon2D = $Planks


func _ready() -> void:
	hp = max_hp
	add_to_group("destructible")


func take_damage(amount: int = 1) -> void:
	hp -= amount
	if _visual:
		_visual.modulate = Color(1.4, 0.9, 0.75) if hp > max_hp / 2 else Color(1.6, 0.6, 0.5)
	if hp <= 0:
		AudioManager.play_sfx("explosion")
		FxPool.spawn_explosion(global_position, 1.0)
		var parent := get_tree().current_scene
		if parent and parent.has_method("add_shake"):
			parent.add_shake(9.0)
		queue_free()
