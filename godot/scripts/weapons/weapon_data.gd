class_name WeaponData
extends Resource
## Data-driven weapon definition supporting magazines, reload timing, recoil & shell casing ejection.

@export var display_name: String = "Assault Rifle"
@export var fire_interval: float = 0.12
@export var bullet_speed: float = 1040.0
@export var damage: int = 1
@export var pellets: int = 1
@export var spread_radians: float = 0.0
@export var bullet_color: Color = Color(1.0, 0.85, 0.28)
@export var mag_size: int = 30
@export var reload_time: float = 1.15
@export var recoil_strength: float = 5.5
@export var eject_casing: bool = true
