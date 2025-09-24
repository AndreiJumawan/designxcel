import React from 'react';
import { Canvas } from '@react-three/fiber';
import { OrbitControls, Environment, useGLTF } from '@react-three/drei';

const Model = ({ modelPath }) => {
  const { scene } = useGLTF(modelPath);
  return <primitive object={scene} />;
};

const ThreeDConfigurator = ({ product }) => {
  const modelPath = product?.model3D || '/models/ergonomic-executive-chair.glb';

  return (
    <div className="bg-white rounded-lg shadow-md p-6">
      <h3 className="text-lg font-semibold mb-4">3D Product Configurator</h3>
      <div className="bg-gray-100 rounded-lg h-64 flex items-center justify-center mb-4" style={{ height: 400 }}>
        <Canvas camera={{ position: [0, 1, 3], fov: 50 }} style={{ width: '100%', height: '100%' }}>
          <ambientLight intensity={0.7} />
          <directionalLight position={[5, 5, 5]} intensity={0.7} />
          <Environment preset="city" />
          <React.Suspense fallback={null}>
            <Model modelPath={modelPath} />
          </React.Suspense>
          <OrbitControls enablePan enableZoom enableRotate />
        </Canvas>
      </div>
      <div className="space-y-3">
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">
            Color
          </label>
          <select className="w-full border border-gray-300 rounded-md px-3 py-2">
            <option value="black">Black</option>
            <option value="white">White</option>
            <option value="brown">Brown</option>
            <option value="gray">Gray</option>
          </select>
        </div>
        
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">
            Material
          </label>
          <select className="w-full border border-gray-300 rounded-md px-3 py-2">
            <option value="leather">Leather</option>
            <option value="fabric">Fabric</option>
            <option value="mesh">Mesh</option>
            <option value="vinyl">Vinyl</option>
          </select>
        </div>
        
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">
            Size
          </label>
          <select className="w-full border border-gray-300 rounded-md px-3 py-2">
            <option value="small">Small</option>
            <option value="medium">Medium</option>
            <option value="large">Large</option>
            <option value="xl">Extra Large</option>
          </select>
        </div>
      </div>
    </div>
  );
};

export default ThreeDConfigurator; 