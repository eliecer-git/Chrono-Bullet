// ============================================================
// CHRONO BULLET - PISTOLA TÁCTICA 3D (PRUEBA de Claude)
// Archivo independiente: NO lo usa el juego todavía.
// Uso:  const pistola = window.ChronoPistolaV2.build(THREE, 'skin_default');
//       escena.add(pistola);
// El cañón apunta hacia +X. Largo total aprox. 2.2 unidades
// (escalar con pistola.scale.setScalar(...) para el juego).
// Piezas animables con nombre propio:
//   'corredera'      -> grupo que retrocede al disparar (eje X)
//   'reloj_aguja_*'  -> agujas del reloj (girar en Z local)
// ============================================================
(function () {
  // ---------- Paletas (máx. 3 colores base + 1 emisivo) ----------
  const SKINS = {
    skin_default: { claro: 0x4a5059, oscuro: 0x1d2127, panel: 0x15181d, acento: 0xc9a24a, emisivo: 0x2fe0d0, esfera: 0x1d5652 },
    skin_cartoon: { claro: 0xe9dfc6, oscuro: 0x0c111d, panel: 0x161d30, acento: 0xe8c14a, emisivo: 0x2fe0d0 },
    skin_gold:    { claro: 0xffd54a, oscuro: 0x3a2a08, panel: 0x6b4e12, acento: 0xfff3b0, emisivo: 0xffea00 },
    skin_vortex:  { claro: 0x6d3fc4, oscuro: 0x140a26, panel: 0x2a1650, acento: 0xe8c14a, emisivo: 0xc084fc },
    skin_matrix:  { claro: 0x1f2a24, oscuro: 0x06140d, panel: 0x0b3b26, acento: 0x22c55e, emisivo: 0x4ade80 },
    skin_inferno: { claro: 0xb3261e, oscuro: 0x1a0606, panel: 0x3d0b0b, acento: 0xffb020, emisivo: 0xff3b30 }
  };


  // ---------- Texturas procedurales compartidas (se crean una sola vez) ----------
  let _tex = null;
  function texturas(THREE) {
    if (_tex) return _tex;
    function lienzo(n, pintar) {
      const c = document.createElement('canvas'); c.width = c.height = n;
      const g = c.getContext('2d'); pintar(g, n);
      const t = new THREE.CanvasTexture(c);
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
      return t;
    }
    let semilla = 7;
    const rnd = () => { semilla = (semilla * 16807) % 2147483647; return semilla / 2147483647; };
    // Desgaste: ruido fino + rayones claros (color y rugosidad)
    const desgaste = lienzo(256, (g, n) => {
      const img = g.createImageData(n, n);
      for (let i = 0; i < n * n; i++) {
        const v = 218 + rnd() * 30;
        img.data[i * 4] = img.data[i * 4 + 1] = img.data[i * 4 + 2] = v; img.data[i * 4 + 3] = 255;
      }
      g.putImageData(img, 0, 0);
      for (let i = 0; i < 90; i++) {
        g.strokeStyle = 'rgba(255,255,255,' + (0.15 + rnd() * 0.35) + ')';
        g.lineWidth = 0.5 + rnd();
        const x = rnd() * n, y = rnd() * n, a = rnd() * Math.PI, l = 6 + rnd() * 30;
        g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke();
      }
    });
    desgaste.repeat.set(2, 2);
    // Punteado del agarre (relieve)
    const punteado = lienzo(128, (g, n) => {
      g.fillStyle = '#808080'; g.fillRect(0, 0, n, n);
      for (let y = 0; y < n; y += 8) for (let x = (y / 8) % 2 ? 4 : 0; x < n; x += 8) {
        g.fillStyle = '#d0d0d0'; g.beginPath(); g.arc(x, y, 2.4, 0, Math.PI * 2); g.fill();
      }
    });
    punteado.repeat.set(5, 5);
    _tex = { desgaste, punteado };
    return _tex;
  }

  function build(THREE, skinId) {
    const P = SKINS[skinId] || SKINS.skin_default;

    // ---------- Materiales compartidos ----------
    const T = texturas(THREE);
    const M = {
      claro:   new THREE.MeshStandardMaterial({ color: P.claro,  roughness: 0.42, metalness: 0.55, map: T.desgaste, roughnessMap: T.desgaste }),
      oscuro:  new THREE.MeshStandardMaterial({ color: P.oscuro, roughness: 0.6,  metalness: 0.45, map: T.desgaste, roughnessMap: T.desgaste }),
      panel:   new THREE.MeshStandardMaterial({ color: P.panel,  roughness: 0.9,  metalness: 0.05, bumpMap: T.punteado, bumpScale: 0.012 }),
      acento:  new THREE.MeshStandardMaterial({ color: P.acento, roughness: 0.3,  metalness: 0.9, emissive: P.acento, emissiveIntensity: 0.05 }),
      emisivo: new THREE.MeshStandardMaterial({ color: P.emisivo, emissive: P.emisivo, emissiveIntensity: 1.6, roughness: 0.3 }),
      esfera:  new THREE.MeshStandardMaterial({ color: P.esfera || P.oscuro, roughness: 0.25, metalness: 0.3 }),
      cristal: new THREE.MeshStandardMaterial({ color: 0x9fe8e0, roughness: 0.05, metalness: 0.1, transparent: true, opacity: 0.18 }),
      negro:   new THREE.MeshStandardMaterial({ color: 0x030407, roughness: 0.9 })
    };

    const pistola = new THREE.Group();
    pistola.name = 'pistola_chrono_v2';

    // Ayudante: extruir un perfil 2D con biseles y centrarlo en Z
    function extruir(puntos, grosor, bisel, agujeros) {
      const s = new THREE.Shape();
      s.moveTo(puntos[0][0], puntos[0][1]);
      for (let i = 1; i < puntos.length; i++) {
        const p = puntos[i];
        if (p.length === 4) s.quadraticCurveTo(p[0], p[1], p[2], p[3]);
        else s.lineTo(p[0], p[1]);
      }
      s.closePath();
      (agujeros || []).forEach((h) => {
        const path = new THREE.Path();
        path.moveTo(h[0][0], h[0][1]);
        for (let i = 1; i < h.length; i++) {
          const p = h[i];
          if (p.length === 4) path.quadraticCurveTo(p[0], p[1], p[2], p[3]);
          else path.lineTo(p[0], p[1]);
        }
        path.closePath();
        s.holes.push(path);
      });
      const g = new THREE.ExtrudeGeometry(s, {
        depth: grosor, bevelEnabled: true,
        bevelThickness: bisel, bevelSize: bisel, bevelSegments: 3, curveSegments: 10
      });
      g.translate(0, 0, -grosor / 2);
      g.computeVertexNormals();
      return g;
    }
    function caja(nombre, mat, sx, sy, sz, x, y, z, padre) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), mat);
      m.name = nombre; m.position.set(x, y, z);
      (padre || pistola).add(m);
      return m;
    }

    // ============================================================
    // 1. CORREDERA (zona clara) - grupo animable
    // ============================================================
    const corredera = new THREE.Group();
    corredera.name = 'corredera';
    pistola.add(corredera);

    const ANCHO_C = 0.23, BISEL_C = 0.035;
    const ladoC = ANCHO_C / 2 + BISEL_C; // superficie lateral de la corredera

    const correderaCuerpo = new THREE.Mesh(extruir([
      [-0.92, 0.02], [1.06, 0.02], [1.12, 0.10], [1.12, 0.27], [1.0, 0.38],
      [-0.84, 0.38], [-0.95, 0.27]
    ], ANCHO_C, BISEL_C), M.claro);
    correderaCuerpo.name = 'corredera_cuerpo';
    corredera.add(correderaCuerpo);

    // Estrías inclinadas: traseras (7) y delanteras (5), en ambos lados
    function estrias(x0, n) {
      for (let i = 0; i < n; i++) {
        const x = x0 + i * 0.042;
        [1, -1].forEach((lado) => {
          const e = caja('estria', M.negro, 0.016, 0.25, 0.014, x, 0.2, lado * (ladoC - 0.002), corredera);
          e.rotation.z = 0.16;
        });
      }
    }
    estrias(-0.84, 7);
    estrias(0.66, 5);
    // Escalón superior de la corredera (costilla plana)
    caja('corredera_costilla', M.claro, 1.55, 0.03, 0.12, 0.05, 0.42, 0, corredera);

    // Franja dorada inferior de la corredera
    [1, -1].forEach((lado) => caja('corredera_filo', M.acento, 1.9, 0.022, 0.012, 0.08, 0.05, lado * (ladoC - 0.002), corredera));

    // Ventana de expulsión con el cañón de latón visible arriba
    caja('ventana_expulsion', M.negro, 0.42, 0.045, 0.17, 0.26, 0.425, 0.02, corredera);
    caja('canon_capucha', M.acento, 0.38, 0.05, 0.12, 0.26, 0.445, 0.0, corredera);
    caja('ventana_lateral', M.negro, 0.42, 0.1, 0.012, 0.26, 0.33, ladoC - 0.001, corredera);

    // Franja emisiva superior (energía temporal)
    caja('franja_superior', M.emisivo, 0.45, 0.012, 0.035, -0.32, 0.44, 0, corredera);

    // Miras
    caja('mira_delantera', M.oscuro, 0.06, 0.08, 0.05, 0.93, 0.46, 0, corredera);
    caja('mira_delantera_punto', M.emisivo, 0.03, 0.03, 0.03, 0.935, 0.48, 0, corredera);
    caja('mira_trasera', M.oscuro, 0.09, 0.09, 0.22, -0.76, 0.46, 0, corredera);
    [0.06, -0.06].forEach((z) => caja('mira_trasera_punto', M.emisivo, 0.025, 0.025, 0.03, -0.71, 0.47, z, corredera));

    // Boca del cañón (lo que se ve DE FRENTE)
    const anilloBoca = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, 0.05, 28), M.acento);
    anilloBoca.name = 'boca_anillo';
    anilloBoca.rotation.z = Math.PI / 2;
    anilloBoca.position.set(1.15, 0.19, 0);
    corredera.add(anilloBoca);
    const anilloEnergia = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.012, 10, 32), M.emisivo);
    anilloEnergia.name = 'boca_energia';
    anilloEnergia.rotation.y = Math.PI / 2;
    anilloEnergia.position.set(1.125, 0.19, 0);
    corredera.add(anilloEnergia);
    const anima = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.03, 24), M.negro);
    anima.name = 'boca_anima';
    anima.rotation.z = Math.PI / 2;
    anima.position.set(1.166, 0.19, 0);
    corredera.add(anima);

    // Reloj cronal en ambos lados de la corredera
    function reloj(lado) {
      const g = new THREE.Group();
      g.name = 'reloj_' + (lado > 0 ? 'der' : 'izq');
      g.position.set(-0.30, 0.2, lado * (ladoC + 0.014));
      if (lado < 0) g.rotation.y = Math.PI;
      const aro = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.026, 14, 40), M.acento);
      aro.name = 'reloj_aro';
      const corona = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.05, 12), M.acento);
      corona.name = 'reloj_corona'; corona.position.set(0.13, 0.13, 0); corona.rotation.z = Math.PI / 4;
      const cristal = new THREE.Mesh(new THREE.CircleGeometry(0.135, 36), M.cristal);
      cristal.name = 'reloj_cristal'; cristal.position.z = 0.02;
      g.add(corona, cristal);
      const esfera = new THREE.Mesh(new THREE.CircleGeometry(0.135, 36), M.esfera);
      esfera.name = 'reloj_esfera';
      esfera.position.z = -0.002;
      g.add(aro, esfera);
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2;
        const largo = i % 3 === 0 ? 0.035 : 0.018;
        const marca = new THREE.Mesh(new THREE.BoxGeometry(0.012, largo, 0.006), i % 3 === 0 ? M.acento : M.emisivo);
        marca.name = 'reloj_marca';
        marca.position.set(Math.sin(a) * 0.105, Math.cos(a) * 0.105, 0.003);
        marca.rotation.z = -a;
        g.add(marca);
      }
      const centro = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.012, 12), M.acento);
      centro.rotation.x = Math.PI / 2; centro.position.z = 0.012; centro.name = 'reloj_centro';
      g.add(centro);
      // Agujas (cada una en su pivote para girarlas)
      [['reloj_aguja_minutos', 0.1, 0.012], ['reloj_aguja_horas', 0.068, 0.016]].forEach(([n, largo, ancho], k) => {
        const pivote = new THREE.Group(); pivote.name = n;
        const aguja = new THREE.Mesh(new THREE.BoxGeometry(ancho, largo, 0.005), k === 0 ? M.emisivo : M.acento);
        aguja.position.y = largo / 2; aguja.position.z = 0.007 + k * 0.004;
        pivote.add(aguja);
        pivote.rotation.z = k === 0 ? -0.6 : -2.2;
        g.add(pivote);
      });
      const engInt = new THREE.Mesh(new THREE.TorusGeometry(0.045, 0.008, 6, 16), M.acento);
      engInt.name = 'reloj_engranaje'; engInt.position.set(0, -0.05, 0.002); engInt.scale.setScalar(0.9);
      g.add(engInt);
      corredera.add(g);
    }
    reloj(1); reloj(-1);

    // ============================================================
    // 2. ARMAZÓN + EMPUÑADURA (zona oscura)
    // ============================================================
    const ANCHO_A = 0.21, BISEL_A = 0.025;
    const ladoA = ANCHO_A / 2 + BISEL_A;
    const armazon = new THREE.Mesh(extruir([
      [-0.86, 0.0], [0.95, 0.0], [0.95, -0.17], [0.62, -0.19],
      [0.58, -0.21, 0.57, -0.33], [0.56, -0.50, 0.44, -0.52],
      [0.10, -0.52], [0.04, -0.50, 0.02, -0.44],
      [-0.19, -1.03], [-0.21, -1.08, -0.27, -1.08],
      [-0.70, -1.06], [-0.77, -1.05, -0.76, -0.98],
      [-0.62, -0.34], [-0.66, -0.16, -0.98, -0.08],
      [-1.0, -0.02, -0.92, 0.0]
    ], ANCHO_A, BISEL_A, [[
      [0.12, -0.22], [0.46, -0.22], [0.50, -0.24, 0.49, -0.32],
      [0.47, -0.44], [0.12, -0.44], [0.09, -0.40, 0.10, -0.33]
    ]]), M.oscuro);
    armazon.name = 'armazon';
    pistola.add(armazon);

    // Filo dorado donde se une con la corredera
    [1, -1].forEach((lado) => caja('armazon_filo', M.acento, 1.75, 0.02, 0.01, 0.05, -0.03, lado * (ladoA + 0.002)));

    // Franja turquesa en el lateral del armazón y palancas
    [1, -1].forEach((lado) => {
      caja('armazon_luz', M.emisivo, 0.32, 0.03, 0.01, 0.72, -0.08, lado * (ladoA + 0.002));
      caja('palanca_corredera', M.oscuro, 0.26, 0.05, 0.03, 0.12, -0.06, lado * (ladoA + 0.012));
      caja('palanca_desarme', M.oscuro, 0.07, 0.09, 0.03, 0.42, -0.1, lado * (ladoA + 0.012));
      [[-0.06, -0.33], [-0.47, -0.88], [0.18, -0.06]].forEach(([x, y]) => {
        const t = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.02, 10), M.acento);
        t.name = 'tornillo'; t.rotation.x = Math.PI / 2; t.position.set(x, y, lado * (ladoA + 0.01));
        pistola.add(t);
      });
    });
    // Riel bajo el cañón + luz táctica turquesa (se ve DE FRENTE)
    for (let i = 0; i < 4; i++) caja('riel', M.acento, 0.035, 0.03, 0.2, 0.62 + i * 0.08, -0.205, 0);
    caja('luz_tactica', M.emisivo, 0.012, 0.07, 0.14, 0.982, -0.085, 0);
    caja('luz_tactica_marco', M.acento, 0.01, 0.1, 0.18, 0.976, -0.085, 0);

    // Paneles texturizados de la empuñadura con engranaje dorado
    function panel(lado) {
      const geo = extruir([[-0.07, -0.32], [-0.23, -0.94], [-0.68, -0.94], [-0.56, -0.36]], 0.012, 0.01);
      const p = new THREE.Mesh(geo, M.panel);
      p.name = 'empunadura_panel';
      p.position.z = lado * (ladoA - 0.002);
      pistola.add(p);
      // Ranuras horizontales de agarre
      for (let i = 0; i < 7; i++) {
        const y = -0.36 - i * 0.075;
        if (y < -0.5 && y > -0.74) continue; // hueco para el engranaje
        caja('empunadura_ranura', M.oscuro, 0.3, 0.014, 0.006, -0.315 + (y + 0.32) * 0.2258, y, lado * (ladoA + 0.018));
      }
      // Engranaje (símbolo del tiempo)
      const eng = new THREE.Group(); eng.name = 'engranaje';
      eng.position.set(-0.385, -0.62, lado * (ladoA + 0.022));
      const aro = new THREE.Mesh(new THREE.TorusGeometry(0.07, 0.017, 8, 24), M.acento);
      eng.add(aro);
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        const d = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.035, 0.022), M.acento);
        d.position.set(Math.sin(a) * 0.092, Math.cos(a) * 0.092, 0); d.rotation.z = -a;
        eng.add(d);
      }
      const nucleo = new THREE.Mesh(new THREE.CircleGeometry(0.04, 16), M.emisivo);
      nucleo.position.z = 0.004;
      if (lado < 0) eng.rotation.y = Math.PI;
      eng.add(nucleo);
      pistola.add(eng);
    }
    panel(1); panel(-1);

    // Base del cargador (dorada)
    const base = new THREE.Mesh(extruir([[-0.24, -1.06], [-0.72, -1.04], [-0.73, -1.13], [-0.23, -1.15]], 0.22, 0.02), M.acento);
    base.name = 'cargador_base';
    pistola.add(base);

    // Gatillo
    const gatillo = new THREE.Mesh(extruir([[0.30, -0.21], [0.34, -0.21], [0.33, -0.30, 0.26, -0.40], [0.23, -0.39], [0.29, -0.30]], 0.04, 0.01), M.acento);
    gatillo.name = 'gatillo';
    pistola.add(gatillo);

    // Martillo y seguro
    const martillo = new THREE.Mesh(extruir([[-0.93, 0.24], [-1.04, 0.30], [-1.08, 0.40], [-1.0, 0.42], [-0.92, 0.34]], 0.07, 0.012, [[[-1.0, 0.31], [-1.04, 0.36], [-1.0, 0.38], [-0.97, 0.33]]]), M.oscuro);
    martillo.name = 'martillo'; pistola.add(martillo);
    [1, -1].forEach((lado) => caja('seguro', M.acento, 0.12, 0.035, 0.02, -0.62, 0.0, lado * (ladoA + 0.006)));

    // Centrar el arma (el agarre queda cerca del origen para ponerla en la mano)
    pistola.children.forEach((c) => { c.position.x += 0.35; c.position.y += 0.35; });

    pistola.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
    pistola.userData.materiales = M;
    return pistola;
  }

  window.ChronoPistolaV2 = { build, SKINS };
})();
