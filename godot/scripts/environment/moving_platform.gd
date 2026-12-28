class_name MovingPlatform
extends AnimatableBody2D
## Smooth oscillating platform moving along a local travel offset.

@export var travel_offset: Vector2 = Vector2(180.0, 0.0)
@export var speed: float = 1.4

var _origin: Vector2 = Vector2.ZERO
var _phase: float = 0.0


func _ready() -> void:
	_origin = position


func _physics_process(delta: float) -> void:
	_phase += delta * speed
	var t: float = (sin(_phase) + 1.0) * 0.5
	position = _origin + travel_offset * t
