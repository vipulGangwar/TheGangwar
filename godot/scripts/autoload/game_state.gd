extends Node
## Global game state autoload managing score, lives, health, weapons, grenades, stage, checkpoints & boss HP.

signal health_changed(current: int, maximum: int)
signal lives_changed(lives: int)
signal score_changed(score: int)
signal weapon_changed(weapon_name: String)
signal ammo_changed(current: int, mag_size: int, reloading: bool)
signal grenades_changed(count: int)
signal stage_changed(stage_title: String)
signal objective_changed(objective_text: String)
signal boss_visibility_changed(active: bool, boss_title: String)
signal boss_health_changed(current: int, maximum: int)
signal checkpoint_reached(position: Vector2)
signal game_over_triggered
signal victory_triggered

const MAX_HEALTH: int = 3
const START_LIVES: int = 3
const START_GRENADES: int = 5

var max_health: int = MAX_HEALTH
var health: int = MAX_HEALTH
var lives: int = START_LIVES
var score: int = 0
var grenades: int = START_GRENADES
var active_weapon: String = "Machine Gun"
var stage_title: String = "STAGE 1: JUNGLE"
var boss_active: bool = false
var boss_name: String = ""
var boss_hp: int = 0
var boss_max_hp: int = 1
var respawn_position: Vector2 = Vector2(180.0, 610.0)
var is_ended: bool = false


func reset_run(start_pos: Vector2 = Vector2(180.0, 610.0), new_stage_title: String = "STAGE 1: JUNGLE", keep_score: bool = false) -> void:
	max_health = MAX_HEALTH
	health = MAX_HEALTH
	if not keep_score:
		lives = START_LIVES
		score = 0
	grenades = START_GRENADES
	stage_title = new_stage_title
	boss_active = false
	boss_hp = 0
	boss_max_hp = 1
	respawn_position = start_pos
	is_ended = false
	health_changed.emit(health, max_health)
	lives_changed.emit(lives)
	score_changed.emit(score)
	grenades_changed.emit(grenades)
	weapon_changed.emit(active_weapon)
	stage_changed.emit(stage_title)
	boss_visibility_changed.emit(false, "")


func add_score(points: int) -> void:
	score += points
	score_changed.emit(score)


func set_weapon(weapon_name: String) -> void:
	active_weapon = weapon_name
	weapon_changed.emit(active_weapon)


func set_ammo(current: int, mag_size: int, reloading: bool) -> void:
	ammo_changed.emit(current, mag_size, reloading)


func set_objective(text: String) -> void:
	objective_changed.emit(text)


func use_grenade() -> bool:
	if grenades <= 0:
		return false
	grenades -= 1
	grenades_changed.emit(grenades)
	return true


func add_grenades(amount: int) -> void:
	grenades = min(9, grenades + amount)
	grenades_changed.emit(grenades)


func set_boss_state(active: bool, title: String, current_hp: int, max_hp: int) -> void:
	boss_active = active
	boss_name = title
	boss_hp = max(0, current_hp)
	boss_max_hp = max(1, max_hp)
	boss_visibility_changed.emit(boss_active, boss_name)
	boss_health_changed.emit(boss_hp, boss_max_hp)


func update_boss_hp(current_hp: int) -> void:
	boss_hp = max(0, current_hp)
	boss_health_changed.emit(boss_hp, boss_max_hp)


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
	boss_active = false
	boss_visibility_changed.emit(false, "")
	victory_triggered.emit()
