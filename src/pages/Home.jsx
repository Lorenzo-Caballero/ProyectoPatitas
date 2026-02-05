import React from 'react';
import { useState } from 'react';
import { motion } from 'framer-motion';
import CierreDeCaja from './CierreDeCaja';
import AperturaDeCaja from './AperturaDeCaja';

import ProyectoPatitas from './patitas';
const containerVariants = {
  hidden: {
    opacity: 0
  },
  visible: {
    opacity: 1,
    transition: { duration: .3 }
  },
  exit: {
    x: '-100vw',
    transition: { ease: 'easeInOut' }
  }
}


const Home = () => {
  const [aperturaData, setAperturaData] = useState(null);

  return (
    <motion.main
      variants={containerVariants}
      initial="hidden"
      animate="visible"
      exit="exit"
    >
<ProyectoPatitas endpoint="https://gestoradmin.store/patitas.php?recurso=patitas" />
    </motion.main>
  );
};

export default Home;
