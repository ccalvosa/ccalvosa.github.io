"""Extract an ERA5 model-level profile and a most-unstable parcel trace for the web Skew-T."""
import sys, json, math
import numpy as np, netCDF4 as nc

base = sys.argv[1]            # path prefix up to the variable name
out = sys.argv[2]
d = nc.Dataset(base.format('split')); P = nc.Dataset(base.format('pres')); G = nc.Dataset(base.format('geop'))
T = d['t'][0, :, 0, 0].astype(float) - 273.15
q = d['q'][0, :, 0, 0].astype(float)
u = d['u'][0, :, 0, 0].astype(float); v = d['v'][0, :, 0, 0].astype(float)
p = P['pres'][0, :, 0, 0].astype(float) / 100.0
zsfc = float(d['z'][0, 0, 0, 0]) / 9.80665
z = G['z'][0, :, 0, 0].astype(float) / 9.80665 - zsfc      # height above ground, m
order = np.argsort(-p); p, T, q, u, v, z = p[order], T[order], q[order], u[order], v[order], z[order]

e = q * p / (0.622 + 0.378 * q)                      # vapour pressure, hPa
lnr = np.log(np.maximum(e, 1e-6) / 6.112)
Td = 243.5 * lnr / (17.67 - lnr)

def es(t): return 6.112 * math.exp(17.67 * t / (t + 243.5))
def mixr(e_, p_): return 0.622 * e_ / (p_ - e_)
def theta_e(t, td, pp):  # Bolton 1980
    r = mixr(es(td), pp); tk = t + 273.15
    tl = 1 / (1 / (td + 273.15 - 56) + math.log(tk / (td + 273.15)) / 800) + 56
    th = tk * (1000 / pp) ** (0.2854 * (1 - 0.28 * r))
    return th * math.exp((3.376 / tl - 0.00254) * r * 1000 * (1 + 0.81 * r))

def moist_lapse(t, pp, dp):   # pseudo-adiabatic dT/dp, K per hPa
    tk = t + 273.15; r = mixr(es(t), pp); L = 2.501e6; Rd = 287.04; cp = 1005.7; eps = 0.622
    num = (Rd * tk + L * r) / pp
    den = cp + (L * L * r * eps) / (Rd * tk * tk)
    return num / den * dp

# most-unstable parcel in the lowest 300 hPa
low = p >= p[0] - 300
i0 = max(np.where(low)[0], key=lambda i: theta_e(T[i], Td[i], p[i]))
tp, tdp, pp = T[i0], Td[i0], p[i0]
# LCL (Bolton)
tk, tdk = tp + 273.15, tdp + 273.15
tlcl = 1 / (1 / (tdk - 56) + math.log(tk / tdk) / 800) + 56
plcl = pp * (tlcl / tk) ** 3.5
parcel = []
t = tp
grid = np.arange(pp, 99, -2.0)
for j, pj in enumerate(grid):
    if pj >= plcl:
        t = (tp + 273.15) * (pj / pp) ** 0.2857 - 273.15
    else:
        if parcel and parcel[-1][0] >= plcl > pj:
            t = tlcl - 273.15
        t = t - moist_lapse(t, pj, 2.0)
    parcel.append((round(float(pj), 1), round(float(t), 2)))

keep = p >= 100
idx = np.where(keep)[0]
# thin: every level above 850 hPa is dense; keep ~1 level per 8 hPa
sel, last = [], 1e9
for i in idx:
    if last - p[i] >= 8 or i == idx[-1]:
        sel.append(i); last = p[i]
env = [{"p": round(float(p[i]), 1), "z": int(round(float(z[i]))), "t": round(float(T[i]), 2), "td": round(float(Td[i]), 2),
        "u": round(float(u[i]), 1), "v": round(float(v[i]), 1)} for i in sel]

# Bunkers (2000) storm motion from the full-resolution profile
def at_z(arr, zz): return float(np.interp(zz, z, arr))
zz = np.linspace(0, 6000, 121)
mean = np.array([np.mean([at_z(u, h) for h in zz]), np.mean([at_z(v, h) for h in zz])])
low = np.array([np.mean([at_z(u, h) for h in np.linspace(0, 500, 11)]), np.mean([at_z(v, h) for h in np.linspace(0, 500, 11)])])
top = np.array([np.mean([at_z(u, h) for h in np.linspace(5500, 6000, 11)]), np.mean([at_z(v, h) for h in np.linspace(5500, 6000, 11)])])
shear = top - low
perp = np.array([shear[1], -shear[0]]) / np.linalg.norm(shear) * 7.5
rm, lm = mean + perp, mean - perp
data = {"place": "La Bisbal d'Empordà (41.96 N, 3.04 E)", "time": "2022-08-30 15 UTC",
        "source": "ERA5 model levels", "env": env, "parcel": parcel,
        "parcel_start_hpa": round(float(pp), 1), "lcl_hpa": round(float(plcl), 1),
        "bunkers": {"rm": [round(float(rm[0]), 1), round(float(rm[1]), 1)],
                    "lm": [round(float(lm[0]), 1), round(float(lm[1]), 1)],
                    "mean": [round(float(mean[0]), 1), round(float(mean[1]), 1)]}}
open(out, "w").write("window.SOUNDING = " + json.dumps(data, separators=(",", ":")) + ";\n")
print("bunkers", data["bunkers"], "| 0-6 km bulk shear", round(float(np.linalg.norm(shear)),1), "m/s; z top kept", env[-1]["z"])
print(len(env), "levels; sfc", env[0], "MU parcel from", round(pp), "hPa, LCL", round(plcl), "hPa")
print("parcel at 500:", [x for x in parcel if abs(x[0]-500)<1.1], " env T at ~500:", [e for e in env if 480<e['p']<520][:2])
