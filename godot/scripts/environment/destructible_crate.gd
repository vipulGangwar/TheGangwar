class_name DestructibleCrate
extends StaticBody2D
## Destructible military supply crate granting score points when broken.

@export var max_hp: int = 2
@export var score_value: int = 100

var hp: int = 2
@onready var _visual: Polygon2D = $Visual


func _ready() -> void:
	hp = max_hp
	add_to_group("destructible")


func take_damage(amount: int = 1) -> void:
	hp -= amount
	if _visual:
		_visual.color = Color(1.0, 0.9, 0.65)
		get_tree().create_timer(0.08).timeout.connect(func() -> void:
			if is_instance_valid(_visual):
				_visual.color = Color(0.68, 0.45, 0.22)
		)
	if hp <= 0:
		AudioManager.play_sfx("explosion")
		FxPool.spawn_explosion(global_position + Vector2(0.0, -28.0), 0.7)
		GameState.add_score(score_value)
		queue_free()
