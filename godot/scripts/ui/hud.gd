extends CanvasLayer
## In-game HUD displaying health, lives, grenades, weapon indicator, stage title, score, Boss HP bar & overlays.

@onready var health_bar: ProgressBar = $TopBar/LeftBox/HealthBar
@onready var lives_label: Label = $TopBar/LeftBox/LivesLabel
@onready var weapon_label: Label = $TopBar/LeftBox/WeaponLabel
@onready var grenade_label: Label = $TopBar/LeftBox/GrenadeLabel
@onready var stage_label: Label = $TopBar/CenterBox/StageLabel
@onready var objective_label: Label = $TopBar/CenterBox/ObjectiveLabel
@onready var boss_box: VBoxContainer = $TopBar/CenterBox/BossBox
@onready var boss_name_label: Label = $TopBar/CenterBox/BossBox/BossName
@onready var boss_bar: ProgressBar = $TopBar/CenterBox/BossBox/BossBar
@onready var score_label: Label = $TopBar/RightBox/ScoreLabel
@onready var pause_btn: Button = $TopBar/RightBox/PauseButton
@onready var end_panel: PanelContainer = $EndPanel
@onready var end_title: Label = $EndPanel/VBox/EndTitle
@onready var end_score: Label = $EndPanel/VBox/EndScore
@onready var retry_button: Button = $EndPanel/VBox/RetryButton
@onready var menu_button: Button = $EndPanel/VBox/MenuButton


var _weapon_title: String = "ASSAULT RIFLE [1/5]"
var _ammo_text: String = "30/30"


func _ready() -> void:
	end_panel.visible = false
	boss_box.visible = false
	GameState.health_changed.connect(_on_health_changed)
	GameState.lives_changed.connect(_on_lives_changed)
	GameState.score_changed.connect(_on_score_changed)
	GameState.weapon_changed.connect(_on_weapon_changed)
	GameState.ammo_changed.connect(_on_ammo_changed)
	GameState.grenades_changed.connect(_on_grenades_changed)
	GameState.stage_changed.connect(_on_stage_changed)
	GameState.objective_changed.connect(_on_objective_changed)
	GameState.boss_visibility_changed.connect(_on_boss_visibility_changed)
	GameState.boss_health_changed.connect(_on_boss_health_changed)
	GameState.game_over_triggered.connect(_on_game_over)
	GameState.victory_triggered.connect(_on_victory)
	pause_btn.pressed.connect(_on_pause_pressed)
	retry_button.pressed.connect(_on_retry_pressed)
	menu_button.pressed.connect(_on_menu_pressed)

	_on_health_changed(GameState.health, GameState.max_health)
	_on_lives_changed(GameState.lives)
	_on_score_changed(GameState.score)
	_on_weapon_changed(GameState.active_weapon)
	_on_grenades_changed(GameState.grenades)
	_on_stage_changed(GameState.stage_title)


func _on_health_changed(current: int, maximum: int) -> void:
	health_bar.max_value = maximum
	health_bar.value = current


func _on_lives_changed(lives: int) -> void:
	lives_label.text = "LIVES: %d" % lives


func _on_score_changed(score: int) -> void:
	score_label.text = "SCORE: %05d" % score


func _on_weapon_changed(weapon_name: String) -> void:
	_weapon_title = weapon_name.to_upper()
	_refresh_weapon_label()


func _on_ammo_changed(current: int, mag_size: int, reloading: bool) -> void:
	_ammo_text = "RELOADING..." if reloading else "%d/%d" % [current, mag_size]
	_refresh_weapon_label()


func _refresh_weapon_label() -> void:
	weapon_label.text = "%s  •  AMMO: %s" % [_weapon_title, _ammo_text]


func _on_grenades_changed(count: int) -> void:
	grenade_label.text = "GRENADES: %d [Q]" % count


func _on_stage_changed(title: String) -> void:
	stage_label.text = title


func _on_objective_changed(text: String) -> void:
	if objective_label:
		objective_label.text = text


func _on_pause_pressed() -> void:
	if GameState.is_ended:
		return
	var ev := InputEventAction.new()
	ev.action = "pause"
	ev.pressed = true
	Input.parse_input_event(ev)


func _on_boss_visibility_changed(active: bool, boss_title: String) -> void:
	boss_box.visible = active
	boss_name_label.text = boss_title


func _on_boss_health_changed(current: int, maximum: int) -> void:
	boss_bar.max_value = maximum
	boss_bar.value = current


func _on_game_over() -> void:
	end_title.text = "GAME OVER"
	end_score.text = "FINAL SCORE: %05d" % GameState.score
	end_panel.visible = true


func _on_victory() -> void:
	end_title.text = "MISSION COMPLETE!"
	end_score.text = "FINAL SCORE: %05d" % GameState.score
	end_panel.visible = true


func _on_retry_pressed() -> void:
	get_tree().paused = false
	get_tree().reload_current_scene()


func _on_menu_pressed() -> void:
	get_tree().paused = false
	get_tree().change_scene_to_file("res://scenes/ui/main_menu.tscn")
