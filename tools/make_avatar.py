# Уменьшает утверждённую картинку IDEA FORGE до аватара 256x256.
# blender.exe --background --python tools/make_avatar.py -- исходник.png результат.png [размер, по умолчанию 256]
import bpy, sys
args = sys.argv[sys.argv.index("--") + 1:]
src, dst = args[:2]
size = int(args[2]) if len(args) > 2 else 256
img = bpy.data.images.load(src)
img.scale(size, size)
img.filepath_raw = dst
img.file_format = "PNG"
img.save()
print("AVATAR OK")
