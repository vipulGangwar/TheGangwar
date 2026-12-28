class_name FallingRock
extends Area2D
## Environmental hazard rock that trembles and falls when the player passes underneath.

@export var trigger_dx: float = 160.0
@export var fall_speed: float = 520.0
@export var damage: int = 1

var _triggered: bool = false
var _falling: bool = false
var _delay: float = 0.45
var _origin: Vector2 = Vector2.ZERO


func _ready() -> void:
	_origin = global_position
	body_entered.connect(_on_body_entered)


func _physics_process(delta: float) -> void:
	if not _triggered:
		var player := get_tree().get_first_node_in_group("player") as Node2D
		if player and absf(player.global_position.x - global_position.x) <= trigger_dx and player.global_position.y > global_position.y:
			_triggered = true
		return

	if not _falling:
		_delay -= delta
		global_position.x = _origin.x + randf_range(-4.0, 4.0)
		if _delay <= 0.0:
			_falling = true
		return

	global_position.y += fall_speed * delta
	if global_position.y >= 610.0:
		FxPool.spawn_explosion(global_position, 0.85)
		AudioManager.play_sfx("explosion")
		queue_free()


func _on_body_entered(body: Node) -> void:
	if not _falling:
		return
	if body.has_method("take_damage"):
		body.take_damage(damage)
	FxPool.spawn_explosion(global_position, 0.85)
	AudioManager.play_sfx("explosion")
	queue_free()
