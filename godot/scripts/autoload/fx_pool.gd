extends Node
## Textured VFX pool for realistic sparks, dust, fireballs, dark smoke & dynamic explosion lighting.
## Uses CPUParticles2D + transparent PNG textures for smooth Android GL Compatibility performance.

const MAX_ACTIVE_FX: int = 28

const TEX_FIRE: String = "res://assets/fx/explosion_fire.png"
const TEX_SMOKE: String = "res://assets/fx/smoke_puff.png"
const TEX_DUST: String = "res://assets/fx/dust_puff.png"
const TEX_SPARK: String = "res://assets/fx/spark.png"
const TEX_LIGHT: String = "res://assets/fx/light_radial.png"

var _active_count: int = 0
var _tex_fire: Texture2D
var _tex_smoke: Texture2D
var _tex_dust: Texture2D
var _tex_spark: Texture2D
var _tex_light: Texture2D


func _ready() -> void:
	if ResourceLoader.exists(TEX_FIRE):
		_tex_fire = load(TEX_FIRE)
	if ResourceLoader.exists(TEX_SMOKE):
		_tex_smoke = load(TEX_SMOKE)
	if ResourceLoader.exists(TEX_DUST):
		_tex_dust = load(TEX_DUST)
	if ResourceLoader.exists(TEX_SPARK):
		_tex_spark = load(TEX_SPARK)
	if ResourceLoader.exists(TEX_LIGHT):
		_tex_light = load(TEX_LIGHT)


func spawn_spark(world_pos: Vector2, color: Color = Color(1.0, 0.85, 0.3)) -> void:
	if _active_count >= MAX_ACTIVE_FX:
		return
	var fx := CPUParticles2D.new()
	fx.global_position = world_pos
	fx.texture = _tex_spark
	fx.one_shot = true
	fx.explosiveness = 1.0
	fx.amount = 7
	fx.lifetime = 0.24
	fx.spread = 180.0
	fx.gravity = Vector2(0, 320)
	fx.initial_velocity_min = 80.0
	fx.initial_velocity_max = 195.0
	fx.scale_amount_min = 0.22
	fx.scale_amount_max = 0.48
	fx.color = color
	_attach_temp(fx, 0.45)


func spawn_dust(world_pos: Vector2) -> void:
	if _active_count >= MAX_ACTIVE_FX:
		return
	var fx := CPUParticles2D.new()
	fx.global_position = world_pos
	fx.texture = _tex_dust
	fx.one_shot = true
	fx.explosiveness = 0.85
	fx.amount = 6
	fx.lifetime = 0.42
	fx.direction = Vector2(0, -1)
	fx.spread = 70.0
	fx.gravity = Vector2(0, 50)
	fx.initial_velocity_min = 25.0
	fx.initial_velocity_max = 75.0
	fx.scale_amount_min = 0.28
	fx.scale_amount_max = 0.55
	_attach_temp(fx, 0.6)


func spawn_explosion(world_pos: Vector2, scale_factor: float = 1.0) -> void:
	if _active_count >= MAX_ACTIVE_FX:
		return

	# Dynamic explosion light flash
	if _tex_light != null:
		var host := get_tree().current_scene
		if host != null:
			var flash := PointLight2D.new()
			flash.global_position = world_pos
			flash.texture = _tex_light
			flash.color = Color(1.0, 0.62, 0.22)
			flash.energy = 2.4 * clampf(scale_factor, 0.7, 1.5)
			flash.texture_scale = 2.2 * clampf(scale_factor, 0.7, 1.6)
			host.add_child(flash)
			var tw := flash.create_tween()
			tw.tween_property(flash, "energy", 0.0, 0.28)
			tw.tween_callback(flash.queue_free)

	# Fireball burst
	var fire := CPUParticles2D.new()
	fire.global_position = world_pos
	fire.texture = _tex_fire
	fire.one_shot = true
	fire.explosiveness = 0.95
	fire.amount = int(12 * clampf(scale_factor, 0.6, 1.6))
	fire.lifetime = 0.38
	fire.spread = 180.0
	fire.gravity = Vector2(0, -45)
	fire.initial_velocity_min = 45.0 * scale_factor
	fire.initial_velocity_max = 175.0 * scale_factor
	fire.scale_amount_min = 0.45 * scale_factor
	fire.scale_amount_max = 1.05 * scale_factor
	_attach_temp(fire, 0.6)

	# Dense dark smoke cloud
	var smoke := CPUParticles2D.new()
	smoke.global_position = world_pos
	smoke.texture = _tex_smoke
	smoke.one_shot = true
	smoke.explosiveness = 0.75
	smoke.amount = int(9 * clampf(scale_factor, 0.6, 1.5))
	smoke.lifetime = 0.78
	smoke.spread = 180.0
	smoke.gravity = Vector2(0, -75)
	smoke.initial_velocity_min = 20.0 * scale_factor
	smoke.initial_velocity_max = 90.0 * scale_factor
	smoke.scale_amount_min = 0.55 * scale_factor
	smoke.scale_amount_max = 1.25 * scale_factor
	_attach_temp(smoke, 1.0)

	# Hot flying sparks
	var sparks := CPUParticles2D.new()
	sparks.global_position = world_pos
	sparks.texture = _tex_spark
	sparks.one_shot = true
	sparks.explosiveness = 1.0
	sparks.amount = int(10 * clampf(scale_factor, 0.6, 1.5))
	sparks.lifetime = 0.42
	sparks.spread = 180.0
	sparks.gravity = Vector2(0, 420)
	sparks.initial_velocity_min = 120.0 * scale_factor
	sparks.initial_velocity_max = 280.0 * scale_factor
	sparks.scale_amount_min = 0.25
	sparks.scale_amount_max = 0.52
	_attach_temp(sparks, 0.65)


func _attach_temp(node: CPUParticles2D, lifetime_sec: float) -> void:
	var host := get_tree().current_scene
	if host == null:
		node.queue_free()
		return
	_active_count += 1
	host.add_child(node)
	node.emitting = true
	get_tree().create_timer(lifetime_sec).timeout.connect(func() -> void:
		_active_count = maxi(0, _active_count - 1)
		if is_instance_valid(node):
			node.queue_free()
	)
