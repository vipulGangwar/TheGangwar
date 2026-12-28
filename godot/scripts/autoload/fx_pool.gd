extends Node
## Lightweight reusable VFX pool for sparks, explosions & smoke bursts (Android GL-Compatibility safe).

const MAX_ACTIVE_FX: int = 28

var _active_count: int = 0


func spawn_spark(world_pos: Vector2, color: Color = Color(1.0, 0.85, 0.3)) -> void:
	if _active_count >= MAX_ACTIVE_FX:
		return
	var fx := CPUParticles2D.new()
	fx.global_position = world_pos
	fx.one_shot = true
	fx.explosiveness = 1.0
	fx.amount = 6
	fx.lifetime = 0.24
	fx.spread = 180.0
	fx.gravity = Vector2(0, 320)
	fx.initial_velocity_min = 70.0
	fx.initial_velocity_max = 175.0
	fx.scale_amount_min = 2.0
	fx.scale_amount_max = 4.0
	fx.color = color
	_attach_temp(fx, 0.45)


func spawn_explosion(world_pos: Vector2, scale_factor: float = 1.0) -> void:
	if _active_count >= MAX_ACTIVE_FX:
		return
	# Fireball burst
	var fire := CPUParticles2D.new()
	fire.global_position = world_pos
	fire.one_shot = true
	fire.explosiveness = 0.95
	fire.amount = int(14 * clampf(scale_factor, 0.6, 1.8))
	fire.lifetime = 0.42
	fire.spread = 180.0
	fire.gravity = Vector2(0, -40)
	fire.initial_velocity_min = 50.0 * scale_factor
	fire.initial_velocity_max = 190.0 * scale_factor
	fire.scale_amount_min = 5.0 * scale_factor
	fire.scale_amount_max = 13.0 * scale_factor
	fire.color = Color(1.0, 0.56, 0.16, 0.95)
	_attach_temp(fire, 0.65)

	# Smoke puff
	var smoke := CPUParticles2D.new()
	smoke.global_position = world_pos
	smoke.one_shot = true
	smoke.explosiveness = 0.8
	smoke.amount = int(9 * clampf(scale_factor, 0.6, 1.6))
	smoke.lifetime = 0.72
	smoke.spread = 180.0
	smoke.gravity = Vector2(0, -70)
	smoke.initial_velocity_min = 25.0 * scale_factor
	smoke.initial_velocity_max = 95.0 * scale_factor
	smoke.scale_amount_min = 7.0 * scale_factor
	smoke.scale_amount_max = 16.0 * scale_factor
	smoke.color = Color(0.22, 0.2, 0.18, 0.65)
	_attach_temp(smoke, 0.95)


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
