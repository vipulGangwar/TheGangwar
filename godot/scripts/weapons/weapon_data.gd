class_name WeaponData
extends Resource
## Data-driven weapon definition. Add new .tres resources for Shotgun, Laser, Rocket Launcher & Grenades.

@export var display_name: String = "Machine Gun"
@export var fire_interval: float = 0.14
@export var bullet_speed: float = 980.0
@export var damage: int = 1
@export var pellets: int = 1
@export var spread_radians: float = 0.0
@export var bullet_color: Color = Color(1.0, 0.82, 0.25)
