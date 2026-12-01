"""Normalized side-specific geometry for offline review draft geometryVersion 2."""
import math


def require(ok, message):
    if not ok:
        raise ValueError(message)


def number(value, positive=False):
    return type(value) in (int, float) and math.isfinite(value) and (0 < value <= 1 if positive else 0 <= value <= 1)


def marker(value):
    require(isinstance(value, dict) and set(value) == {'x', 'y', 'r'}, 'invalid marker fields')
    require(number(value['x']) and number(value['y']) and number(value['r'], True), 'invalid marker coordinates')
    return value.copy()


def cross(a, b, c):
    return (b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0])


def on_segment(a, b, c):
    return abs(cross(a, b, c)) < 1e-12 and min(a[0], b[0]) <= c[0] <= max(a[0], b[0]) and min(a[1], b[1]) <= c[1] <= max(a[1], b[1])


def intersects(a, b, c, d):
    return (cross(a, b, c)*cross(a, b, d) < 0 and cross(c, d, a)*cross(c, d, b) < 0) or any((on_segment(a, b, c), on_segment(a, b, d), on_segment(c, d, a), on_segment(c, d, b)))


def hitbox(value):
    require(isinstance(value, dict), 'invalid hitbox')
    shape = value.get('shape')
    if shape == 'polygon':
        require(set(value) == {'shape', 'points'}, 'invalid polygon fields')
        p = value['points']
        require(isinstance(p, list) and 3 <= len(p) <= 64 and all(isinstance(q, list) and len(q) == 2 and all(number(v) for v in q) for q in p), 'invalid polygon points')
        require(len({tuple(q) for q in p}) == len(p), 'duplicate polygon vertex')
        require(abs(sum(p[i-1][0]*q[1]-q[0]*p[i-1][1] for i, q in enumerate(p))) > 1e-12, 'empty polygon')
        for i in range(len(p)):
            for j in range(i):
                if j == i-1 or (j == 0 and i == len(p)-1):
                    continue
                require(not intersects(p[i], p[(i+1) % len(p)], p[j], p[(j+1) % len(p)]), 'self-intersecting polygon')
        return {'shape': shape, 'points': [q[:] for q in p]}
    if shape == 'rect':
        require(set(value) == {'shape', 'x', 'y', 'w', 'h'} and all(number(value[k], k in ('w', 'h')) for k in ('x', 'y', 'w', 'h')), 'invalid rectangle')
        require(value['x']+value['w'] <= 1+1e-12 and value['y']+value['h'] <= 1+1e-12, 'rectangle outside image')
    else:
        require(shape == 'circle' and set(value) == {'shape', 'x', 'y', 'r'}, 'unknown hitbox shape')
        marker({k: value[k] for k in ('x', 'y', 'r')})
        require(value['r'] <= min(value['x'], value['y'], 1-value['x'], 1-value['y'])+1e-12, 'circle outside image')
    return value.copy()


def contains(x, y, b):
    if b['shape'] == 'rect':
        return b['x'] <= x <= b['x']+b['w'] and b['y'] <= y <= b['y']+b['h']
    if b['shape'] == 'circle':
        return math.hypot(x-b['x'], y-b['y']) <= b['r']
    p, inside = b['points'], False
    for i, (bx, by) in enumerate(p):
        ax, ay = p[i-1]
        if on_segment([ax, ay], [bx, by], [x, y]):
            return True
        if (ay > y) != (by > y) and x < (bx-ax)*(y-ay)/(by-ay)+ax:
            inside = not inside
    return inside


def region_geometry(region):
    require(isinstance(region.get('markers'), list) and len(region['markers']) == 2 and isinstance(region.get('hitboxes'), list) and len(region['hitboxes']) == 2, 'two ordered markers and hitboxes required')
    return {'markers': [marker(m) for m in region['markers']], 'hitboxes': [hitbox(b) for b in region['hitboxes']]}


def validate_markers(regions):
    for side in (0, 1):
        for r in regions:
            m = r['markers'][side]
            hits = [other['id'] for other in regions if contains(m['x'], m['y'], other['hitboxes'][side])]
            require(hits == [r['id']], 'marker must identify exactly its own answer on each side')
