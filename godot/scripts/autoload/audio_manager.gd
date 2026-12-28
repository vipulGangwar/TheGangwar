extends Node
## Reusable audio manager autoload. Automatically loads OGG/WAV files placed in res://assets/audio/.

const SFX_PATHS: Dictionary = {
	"shoot": "res://assets/audio/sfx_machine_gun.ogg",
	"enemy_shoot": "res://assets/audio/sfx_enemy_shoot.ogg",
	"hit": "res://assets/audio/sfx_hit.ogg",
	"explosion": "res://assets/audio/sfx_explosion.ogg",
	"jump": "res://assets/audio/sfx_jump.ogg",
	"hurt": "res://assets/audio/sfx_hurt.ogg",
	"victory": "res://assets/audio/sfx_victory.ogg",
}

var muted: bool = false
var _sfx_cache: Dictionary = {}
var _music_player: AudioStreamPlayer


func _ready() -> void:
	process_mode = Node.PROCESS_MODE_ALWAYS
	_music_player = AudioStreamPlayer.new()
	add_child(_music_player)
	for key: String in SFX_PATHS.keys():
		var path: String = SFX_PATHS[key]
		if ResourceLoader.exists(path):
			_sfx_cache[key] = load(path)


func play_sfx(sound_name: String, volume_db: float = -4.0) -> void:
	if muted:
		return
	if not _sfx_cache.has(sound_name):
		return
	var player := AudioStreamPlayer.new()
	player.stream = _sfx_cache[sound_name]
	player.volume_db = volume_db
	add_child(player)
	player.finished.connect(player.queue_free)
	player.play()


func play_music(path: String, volume_db: float = -8.0) -> void:
	if not ResourceLoader.exists(path):
		return
	var stream := load(path) as AudioStream
	if stream == null:
		return
	_music_player.stream = stream
	_music_player.volume_db = volume_db
	_music_player.play()


func toggle_mute() -> bool:
	muted = not muted
	_music_player.stream_paused = muted
	return muted
