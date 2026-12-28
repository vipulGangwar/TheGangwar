extends Node
## Global game state autoload managing score, lives, health, weapon, checkpoints, and stage status.

signal health_changed(current: int, maximum: int)
signal lives_changed(lives: int)
signal score_changed(score: int)
signal weapon_changed(weapon_name: String)
signal checkpoint_reached(position: Vector2)
signal game_over_triggered
signal victory_triggered

const MAX_HEALTH: int = 3
const START_LIVES: int = 3

var max_health: int = MAX_HEALTH
var health: int = MAX_HEALTH
var lives: int = START_LIVES
var score: int = 0
var active_weapon: String = "Machine Gun"
var respawn_position: Vector2 = Vector2(180.0, 520.0)
var is_ended: bool = false


func reset_run(start_pos: Vector2 = Vector2(180.0, 520.0)) -> void:
	max_health = MAX_HEALTH
	health = MAX_HEALTH
	lives = START_LIVES
	score = 0
	active_weapon = "Machine Gun"
	respawn_position = start_pos
	is_ended = false
	health_changed.emit(health, max_health)
	lives_changed.emit(lives)
	score_changed.emit(score)
	weapon_changed.emit(active_weapon)


func add_score(points: int) -> void:
	score += points
	score_changed.emit(score)


func set_weapon(weapon_name: String) -> void:
	active_weapon = weapon_name
	weapon_changed.emit(active_weapon)


func set_checkpoint(pos: Vector2) -> void:
	respawn_position = pos
	checkpoint_reached.emit(pos)


func damage_player(amount: int = 1) -> bool:
	if is_ended:
		return false
	health = max(0, health - amount)
	health_changed.emit(health, max_health)
	if health <= 0:
		lives = max(0, lives - 1)
		lives_changed.emit(lives)
		if lives <= 0:
			is_ended = true
			game_over_triggered.emit()
			return true
		health = max_health
		health_changed.emit(health, max_health)
		return true
	return false


func trigger_victory() -> void:
	if is_ended:
		return
	is_ended = true
	victory_triggered.emit()
