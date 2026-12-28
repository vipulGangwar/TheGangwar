extends CanvasLayer
## In-game HUD displaying health bar, lives, score, weapon indicator, and Victory / Game Over overlays.

@onready var health_bar: ProgressBar = $TopBar/LeftBox/HealthBar
@onready var lives_label: Label = $TopBar/LeftBox/LivesLabel
@onready var weapon_label: Label = $TopBar/LeftBox/WeaponLabel
@onready var score_label: Label = $TopBar/RightBox/ScoreLabel
@onready var end_panel: PanelContainer = $EndPanel
@onready var end_title: Label = $EndPanel/VBox/EndTitle
@onready var end_score: Label = $EndPanel/VBox/EndScore
@onready var retry_button: Button = $EndPanel/VBox/RetryButton
@onready var menu_button: Button = $EndPanel/VBox/MenuButton


func _ready() -> void:
	end_panel.visible = false
	GameState.health_changed.connect(_on_health_changed)
	GameState.lives_changed.connect(_on_lives_changed)
	GameState.score_changed.connect(_on_score_changed)
	GameState.weapon_changed.connect(_on_weapon_changed)
	GameState.game_over_triggered.connect(_on_game_over)
	GameState.victory_triggered.connect(_on_victory)
	retry_button.pressed.connect(_on_retry_pressed)
	menu_button.pressed.connect(_on_menu_pressed)

	_on_health_changed(GameState.health, GameState.max_health)
	_on_lives_changed(GameState.lives)
	_on_score_changed(GameState.score)
	_on_weapon_changed(GameState.active_weapon)


func _on_health_changed(current: int, maximum: int) -> void:
	health_bar.max_value = maximum
	health_bar.value = current


func _on_lives_changed(lives: int) -> void:
	lives_label.text = "LIVES: %d" % lives


func _on_score_changed(score: int) -> void:
	score_label.text = "SCORE: %05d" % score


func _on_weapon_changed(weapon_name: String) -> void:
	weapon_label.text = "WEAPON: %s" % weapon_name.to_upper()


func _on_game_over() -> void:
	end_title.text = "GAME OVER"
	end_score.text = "FINAL SCORE: %05d" % GameState.score
	end_panel.visible = true


func _on_victory() -> void:
	end_title.text = "STAGE CLEAR!"
	end_score.text = "FINAL SCORE: %05d" % GameState.score
	end_panel.visible = true


func _on_retry_pressed() -> void:
	get_tree().paused = false
	get_tree().reload_current_scene()


func _on_menu_pressed() -> void:
	get_tree().paused = false
	get_tree().change_scene_to_file("res://scenes/ui/main_menu.tscn")
