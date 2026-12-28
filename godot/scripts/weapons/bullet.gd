class_name Bullet
extends Area2D
## Reusable projectile for both player and enemy weapons with lifetime and impact detection.

@export var speed: float = 980.0
@export var damage: int = 1
@export var max_lifetime: float = 1.6
@export var is_enemy_bullet: bool = false

var direction: Vector2 = Vector2.RIGHT
var _elapsed: float = 0.0

@onready var _visual: Polygon2D = $Visual


func configure(dir: Vector2, new_speed: float, new_damage: int, color: Color, from_enemy: bool) -> void:
	direction = dir.normalized()
	speed = new_speed
	damage = new_damage
	is_enemy_bullet = from_enemy
	rotation = direction.angle()
	if _visual:
		_visual.color = color
	# Layer 4 = PlayerBullets, Layer 5 = EnemyBullets
	if from_enemy:
		collision_layer = 1 << 4
		collision_mask = (1 << 0) | (1 << 1) # World + Player
	else:
		collision_layer = 1 << 3
		collision_mask = (1 << 0) | (1 << 2) | (1 << 5) # World + Enemies + Props


func _ready() -> void:
	body_entered.connect(_on_body_entered)
	area_entered.connect(_on_area_entered)


func _physics_process(delta: float) -> void:
	global_position += direction * speed * delta
	_elapsed += delta
	if _elapsed >= max_lifetime:
		queue_free()


func _on_body_entered(body: Node) -> void:
	if body.has_method("take_damage"):
		body.take_damage(damage)
	queue_free()


func _on_area_entered(area: Area2D) -> void:
	if area.has_method("take_damage"):
		area.take_damage(damage)
	queue_free()
