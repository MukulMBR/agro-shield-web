import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';

export interface Bottle3DTheme {
  id: string;
  brandTitle: string;
  subLabel: string;
  packText: string;
  priceText?: string;
  toxicity?: 'green' | 'blue' | 'yellow' | 'red';
  shape?: 'bottle' | 'pouch';
  scaleFactor?: number;
  bodyColor: string;
  labelBg: string;
  accentColor: string;
  capColor: string;
}

const TOXICITY_HEX: Record<'green' | 'blue' | 'yellow' | 'red', string> = {
  green: '#16A34A',
  blue: '#0284C7',
  yellow: '#EAB308',
  red: '#DC2626',
};

interface FloatingBottle3DProps {
  theme: Bottle3DTheme;
  reducedMotion?: boolean;
  className?: string;
}

function createLabelTexture(theme: Bottle3DTheme): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  // Base label background
  ctx.fillStyle = theme.labelBg;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Subtle top & bottom gold/accent border stripes
  ctx.fillStyle = theme.accentColor;
  ctx.fillRect(0, 0, canvas.width, 22);
  ctx.fillRect(0, canvas.height - 22, canvas.width, 22);

  // Clean front label focal area (centered at x=512 so it wraps seamlessly on front face)
  ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
  ctx.fillRect(280, 44, 464, 424);

  // Shield emblem
  ctx.save();
  ctx.translate(512, 145);
  ctx.beginPath();
  ctx.moveTo(0, -52);
  ctx.lineTo(44, -34);
  ctx.lineTo(40, 18);
  ctx.quadraticCurveTo(0, 56, 0, 56);
  ctx.quadraticCurveTo(0, 56, -40, 18);
  ctx.lineTo(-44, -34);
  ctx.closePath();
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();
  ctx.lineWidth = 5;
  ctx.strokeStyle = theme.accentColor;
  ctx.stroke();

  // Inner leaf
  ctx.beginPath();
  ctx.moveTo(0, -28);
  ctx.bezierCurveTo(22, -10, 20, 18, 0, 32);
  ctx.bezierCurveTo(-20, 18, -22, -10, 0, -28);
  ctx.fillStyle = theme.labelBg;
  ctx.fill();
  ctx.restore();

  // Product Name
  ctx.fillStyle = '#FFFFFF';
  ctx.textAlign = 'center';
  ctx.font = '700 40px "Plus Jakarta Sans", Arial, sans-serif';
  ctx.fillText(theme.brandTitle, 512, 265);

  // Ingredient / Sublabel
  ctx.fillStyle = '#D1FAE5';
  ctx.font = '600 22px "Plus Jakarta Sans", Arial, sans-serif';
  ctx.fillText(theme.subLabel, 512, 310);

  // Pack Pill + Price
  const badgeText = theme.priceText ? `${theme.packText} • ${theme.priceText}` : theme.packText;
  const pillW = theme.priceText ? 260 : 160;
  ctx.fillStyle = theme.accentColor;
  ctx.beginPath();
  ctx.roundRect(512 - pillW / 2, 345, pillW, 46, 23);
  ctx.fill();
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '700 22px "JetBrains Mono", monospace';
  ctx.fillText(badgeText, 512, 375);

  // Authentic Toxicity Diamond on right side of front focal area
  if (theme.toxicity) {
    ctx.save();
    ctx.translate(678, 132);
    ctx.rotate(Math.PI / 4);
    ctx.fillStyle = TOXICITY_HEX[theme.toxicity];
    ctx.fillRect(-22, -22, 44, 44);
    ctx.lineWidth = 4;
    ctx.strokeStyle = '#FFFFFF';
    ctx.strokeRect(-22, -22, 44, 44);
    ctx.restore();
  }

  // Authentic Guarantee strip
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.font = '600 16px "Plus Jakarta Sans", Arial, sans-serif';
  ctx.fillText('BATCH & EXPIRY TRACKED • ANNAPURNA AGRO SHIELD', 512, 440);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

function createShadowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(128, 128, 12, 128, 128, 120);
  grad.addColorStop(0, 'rgba(15, 45, 25, 0.36)');
  grad.addColorStop(0.55, 'rgba(15, 45, 25, 0.14)');
  grad.addColorStop(1, 'rgba(15, 45, 25, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);
  return new THREE.CanvasTexture(canvas);
}

/**
 * Interactive 360-degree Drag-to-Spin Three.js 3D Agro Bottle on a grounded Studio Turntable.
 */
export function FloatingBottle3D({
  theme,
  reducedMotion = false,
  className = '',
}: FloatingBottle3DProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [webglFailed, setWebglFailed] = useState(false);

  // Live theme refs so switching products updates materials seamlessly without tearing down WebGL
  const sceneObjsRef = useRef<{
    bodyMat: THREE.MeshStandardMaterial;
    labelMat: THREE.MeshStandardMaterial;
    pouchMat: THREE.MeshStandardMaterial;
    pouchFrontMat: THREE.MeshStandardMaterial;
    capMat: THREE.MeshStandardMaterial;
    ringMat: THREE.MeshStandardMaterial;
    bottleSubGroup: THREE.Group;
    pouchSubGroup: THREE.Group;
    targetScale: number;
    labelTex: THREE.CanvasTexture;
    spinBoost: number;
  } | null>(null);

  useEffect(() => {
    const objs = sceneObjsRef.current;
    if (!objs) return;
    objs.bodyMat.color.set(theme.bodyColor);
    objs.pouchMat.color.set(theme.labelBg);
    objs.capMat.color.set(theme.capColor);
    objs.ringMat.color.set(theme.accentColor);
    objs.bottleSubGroup.visible = theme.shape !== 'pouch';
    objs.pouchSubGroup.visible = theme.shape === 'pouch';
    objs.targetScale = theme.scaleFactor ?? 1;
    const nextTex = createLabelTexture(theme);
    objs.labelTex.dispose();
    objs.labelTex = nextTex;
    objs.labelMat.map = nextTex;
    objs.labelMat.needsUpdate = true;
    objs.pouchFrontMat.map = nextTex;
    objs.pouchFrontMat.needsUpdate = true;
    objs.spinBoost = 0.28; // crisp turntable showcase spin when user switches formulation
  }, [theme]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    let renderer: THREE.WebGLRenderer | null = null;
    try {
      renderer = new THREE.WebGLRenderer({
        alpha: true,
        antialias: true,
        powerPreference: 'high-performance',
      });
    } catch {
      setWebglFailed(true);
      return;
    }

    const width = container.clientWidth || 380;
    const height = container.clientHeight || 380;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    renderer.setClearColor(0x000000, 0);
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(32, width / height, 0.1, 100);
    camera.position.set(0, 0.52, 6.85);
    camera.lookAt(0, -0.05, 0);

    // Crisp Studio Softbox Lighting
    scene.add(new THREE.AmbientLight(0xffffff, 1.45));

    const keyLight = new THREE.DirectionalLight(0xfffbeb, 2.1);
    keyLight.position.set(4, 6, 5);
    scene.add(keyLight);

    const fillLight = new THREE.DirectionalLight(0xd1fae5, 1.1);
    fillLight.position.set(-5, 3, 2);
    scene.add(fillLight);

    const rimLight = new THREE.DirectionalLight(0xffffff, 0.9);
    rimLight.position.set(0, 4, -5);
    scene.add(rimLight);

    const stageGroup = new THREE.Group();
    scene.add(stageGroup);

    // 1. Grounded Turntable Pedestal + Soft Contact Shadow
    const shadowTex = createShadowTexture();
    const shadowPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(2.6, 2.6),
      new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false })
    );
    shadowPlane.rotation.x = -Math.PI / 2;
    shadowPlane.position.y = -1.43;
    stageGroup.add(shadowPlane);

    const pedestal = new THREE.Mesh(
      new THREE.CylinderGeometry(1.45, 1.55, 0.14, 64),
      new THREE.MeshStandardMaterial({ color: 0xecfdf5, roughness: 0.45, metalness: 0.05 })
    );
    pedestal.position.y = -1.52;
    stageGroup.add(pedestal);

    const pedestalRim = new THREE.Mesh(
      new THREE.TorusGeometry(1.48, 0.025, 16, 64),
      new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.3, metalness: 0.2 })
    );
    pedestalRim.rotation.x = Math.PI / 2;
    pedestalRim.position.y = -1.45;
    stageGroup.add(pedestalRim);

    // 2. Interactive Pack Group (Bottle + Stand-Up Granule Pouch toggle)
    const bottleGroup = new THREE.Group();
    const initialScale = theme.scaleFactor ?? 1;
    bottleGroup.scale.setScalar(initialScale);
    stageGroup.add(bottleGroup);

    const bottleSubGroup = new THREE.Group();
    bottleSubGroup.visible = theme.shape !== 'pouch';
    bottleGroup.add(bottleSubGroup);

    const profile: THREE.Vector2[] = [
      new THREE.Vector2(0.0, -1.42),
      new THREE.Vector2(0.76, -1.42),
      new THREE.Vector2(0.84, -1.32),
      new THREE.Vector2(0.84, 0.48),
      new THREE.Vector2(0.76, 0.76),
      new THREE.Vector2(0.42, 1.02),
      new THREE.Vector2(0.38, 1.2),
      new THREE.Vector2(0.0, 1.2),
    ];
    const bodyMat = new THREE.MeshStandardMaterial({
      color: theme.bodyColor,
      roughness: 0.28,
      metalness: 0.05,
    });
    const bodyMesh = new THREE.Mesh(new THREE.LatheGeometry(profile, 64), bodyMat);
    bottleSubGroup.add(bodyMesh);

    // Wrapped CanvasTexture Label (rotated so front face x=512 aligns to camera +Z)
    const labelTex = createLabelTexture(theme);
    const labelMat = new THREE.MeshStandardMaterial({
      map: labelTex,
      roughness: 0.38,
      metalness: 0.05,
    });
    const labelGeo = new THREE.CylinderGeometry(0.846, 0.846, 1.42, 64, 1, true);
    const labelMesh = new THREE.Mesh(labelGeo, labelMat);
    labelMesh.position.y = -0.4;
    labelMesh.rotation.y = Math.PI;
    bottleSubGroup.add(labelMesh);

    // Ribbed Safety Cap
    const capMat = new THREE.MeshStandardMaterial({
      color: theme.capColor,
      roughness: 0.32,
      metalness: 0.08,
    });
    const capMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.43, 0.44, 0.34, 32), capMat);
    capMesh.position.y = 1.35;
    bottleSubGroup.add(capMesh);

    // Accent Collar Ring
    const ringMat = new THREE.MeshStandardMaterial({
      color: theme.accentColor,
      roughness: 0.25,
      metalness: 0.4,
    });
    const collar = new THREE.Mesh(new THREE.TorusGeometry(0.43, 0.03, 16, 48), ringMat);
    collar.rotation.x = Math.PI / 2;
    collar.position.y = 1.18;
    bottleSubGroup.add(collar);

    // Translucent Graduated Measuring Cup
    const cupMat = new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.32,
      roughness: 0.12,
      side: THREE.DoubleSide,
    });
    const cupMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(0.49, 0.45, 0.5, 36, 1, true),
      cupMat
    );
    cupMesh.position.y = 1.5;
    bottleSubGroup.add(cupMesh);

    // 2B. Stand-Up Pouch Geometry for Granular / Powder Formulations
    const pouchSubGroup = new THREE.Group();
    pouchSubGroup.visible = theme.shape === 'pouch';
    bottleGroup.add(pouchSubGroup);

    const pouchMat = new THREE.MeshStandardMaterial({
      color: theme.labelBg,
      roughness: 0.36,
      metalness: 0.14,
    });
    const pouchBody = new THREE.Mesh(new THREE.BoxGeometry(1.48, 2.32, 0.56), pouchMat);
    pouchBody.position.y = -0.22;
    pouchSubGroup.add(pouchBody);

    const pouchFrontMat = new THREE.MeshStandardMaterial({
      map: labelTex,
      roughness: 0.34,
      metalness: 0.06,
    });
    const pouchFront = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 1.96), pouchFrontMat);
    pouchFront.position.set(0, -0.22, 0.285);
    pouchSubGroup.add(pouchFront);

    const pouchBack = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 1.96), pouchFrontMat);
    pouchBack.position.set(0, -0.22, -0.285);
    pouchBack.rotation.y = Math.PI;
    pouchSubGroup.add(pouchBack);

    const pouchSeal = new THREE.Mesh(new THREE.BoxGeometry(1.52, 0.22, 0.14), capMat);
    pouchSeal.position.y = 1.05;
    pouchSubGroup.add(pouchSeal);

    sceneObjsRef.current = {
      bodyMat,
      labelMat,
      pouchMat,
      pouchFrontMat,
      capMat,
      ringMat,
      bottleSubGroup,
      pouchSubGroup,
      targetScale: initialScale,
      labelTex,
      spinBoost: 0,
    };

    // Interactive Drag-to-Spin + Inertia State
    let isDragging = false;
    let lastX = 0;
    let lastY = 0;
    let targetRotY = 0;
    let currentRotY = 0;
    let targetRotX = 0.04;
    let currentRotX = 0.04;
    let velocityY = 0;

    const onPointerDown = (e: PointerEvent) => {
      isDragging = true;
      lastX = e.clientX;
      lastY = e.clientY;
      velocityY = 0;
      (e.currentTarget as HTMLElement)?.setPointerCapture?.(e.pointerId);
    };

    const onPointerMove = (e: PointerEvent) => {
      if (!isDragging) return;
      const dx = e.clientX - lastX;
      const dy = e.clientY - lastY;
      lastX = e.clientX;
      lastY = e.clientY;
      targetRotY += dx * 0.012;
      velocityY = dx * 0.008;
      targetRotX = Math.max(-0.22, Math.min(0.32, targetRotX + dy * 0.005));
    };

    const onPointerUp = () => {
      isDragging = false;
    };

    const domEl = renderer.domElement;
    domEl.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);

    const onResize = () => {
      if (!container || !renderer) return;
      const w = container.clientWidth || 380;
      const h = container.clientHeight || 380;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', onResize);

    let rafId = 0;
    let isInView = true;

    const animate = () => {
      if (!renderer || !isInView) return;
      const objs = sceneObjsRef.current;

      if (objs) {
        const nextScale = bottleGroup.scale.x + (objs.targetScale - bottleGroup.scale.x) * 0.12;
        bottleGroup.scale.setScalar(nextScale);
      }

      if (!reducedMotion) {
        if (!isDragging) {
          targetRotY += 0.004 + velocityY + (objs?.spinBoost || 0);
          velocityY *= 0.94;
          if (objs && objs.spinBoost > 0.001) objs.spinBoost *= 0.9;
          targetRotX += (0.04 - targetRotX) * 0.04;
        }
        currentRotY += (targetRotY - currentRotY) * 0.14;
        currentRotX += (targetRotX - currentRotX) * 0.14;

        bottleGroup.rotation.y = currentRotY;
        stageGroup.rotation.x = currentRotX;
      }

      renderer.render(scene, camera);
      if (!reducedMotion && isInView) {
        rafId = requestAnimationFrame(animate);
      }
    };

    const observer =
      typeof IntersectionObserver !== 'undefined'
        ? new IntersectionObserver(
            (entries) => {
              const visible = entries[0]?.isIntersecting ?? true;
              if (visible === isInView) return;
              isInView = visible;
              if (visible) {
                animate();
              } else if (rafId) {
                cancelAnimationFrame(rafId);
                rafId = 0;
              }
            },
            { threshold: 0.05 }
          )
        : null;
    observer?.observe(container);

    animate();

    return () => {
      observer?.disconnect();
      if (rafId) cancelAnimationFrame(rafId);
      domEl.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('resize', onResize);
      shadowTex.dispose();
      sceneObjsRef.current?.labelTex.dispose();
      sceneObjsRef.current = null;
      renderer?.dispose();
      if (renderer?.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reducedMotion]);

  if (webglFailed) return null;

  return (
    <div
      ref={mountRef}
      className={`cursor-grab active:cursor-grabbing touch-none select-none ${className}`}
      aria-label="Interactive 360 degree 3D agro bottle viewer"
    />
  );
}
