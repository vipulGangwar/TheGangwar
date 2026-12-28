class_name WeaponPickup
extends Area2D
## Collectible power-up granting a weapon unlock/switch and bonus grenades.

@export var weapon_resource: WeaponData
@export var bonus_grenades: int = 2
@export var score_value: int = 250

var _base_y: float = 0.0
var _bob_phase: float = 0.0

@onready var label: Label = $Label


func _ready() -> void:
	_base_y = position.y
	body_entered.connect(_on_body_entered)
	if weapon_resource and label:
		label.text = weapon_resource.display_name.left(1).to_upper()


func _process(delta: float) -> void:
	_bob_phase += delta * 4.5
	position.y = _base_y + sin(_bob_phase) * 7.0


func _on_body_entered(body: Node) -> void:
	if not body.is_in_group("player"):
		return
	if weapon_resource and body.has_method("equip_weapon"):
		body.equip_weapon(weapon_resource)
	if bonus_grenades > 0:
		GameState.add_grenades(bonus_grenades)
	GameState.add_score(score_value)
	AudioManager.play_sfx("victory")
	queue_free()
