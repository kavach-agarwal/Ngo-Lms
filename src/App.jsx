// import { BrowserRouter, Routes, Route } from 'react-router-dom'
// import { useEffect } from 'react'

// import Login from './pages/login'
// import Signup from './pages/signup'
// import ResetPassword from './pages/ResetPassword'

// import AdminDashboard from './pages/AdminDashboard'
// import CoordinatorDashboard from './pages/CoordinatorDashboard'
// import UserDashboard from './pages/UserDashboard'

// import ProtectedRoute from './components/ProtectedRoute'

// import logo from './assets/logo.png'

// function App() {
//   useEffect(() => {
//     const link =
//       document.querySelector("link[rel*='icon']") ||
//       document.createElement('link')

//     link.type = 'image/png'
//     link.rel = 'shortcut icon'
//     link.href = logo

//     document.head.appendChild(link)
//   }, [])

//   return (
//     <BrowserRouter>
//       <Routes>
//         {/* Public Routes */}
//         <Route path="/" element={<Login />} />
//         <Route path="/signup" element={<Signup />} />
//         <Route path="/reset-password" element={<ResetPassword />} />

//         {/* Protected Routes */}
//         <Route
//           path="/admin"
//           element={
//             <ProtectedRoute allowedRole="admin">
//               <AdminDashboard />
//             </ProtectedRoute>
//           }
//         />

//         <Route
//           path="/coordinator"
//           element={
//             <ProtectedRoute allowedRole="coordinator">
//               <CoordinatorDashboard />
//             </ProtectedRoute>
//           }
//         />

//         <Route
//           path="/user"
//           element={
//             <ProtectedRoute allowedRole="user">
//               <UserDashboard />
//             </ProtectedRoute>
//           }
//         />
//       </Routes>
//     </BrowserRouter>
//   )
// }

// export default App
import { BrowserRouter, Routes, Route } from 'react-router-dom'
import { useEffect } from 'react'

import Login from './pages/login'
import Signup from './pages/signup'
import ResetPassword from './pages/ResetPassword'

import AdminDashboard from './pages/AdminDashboard'
import CoordinatorDashboard from './pages/CoordinatorDashboard'
import UserDashboard from './pages/UserDashboard'

import ProtectedRoute from './components/ProtectedRoute'

import logo from './assets/logo2.png'

function App() {
  useEffect(() => {
    const link =
      document.querySelector("link[rel*='icon']") ||
      document.createElement('link')

    link.type = 'image/png'
    link.rel = 'shortcut icon'
    link.href = logo

    document.head.appendChild(link)
  }, [])

  return (
    <BrowserRouter>
      <Routes>
        {/* Public Routes */}
        <Route path="/" element={<Login />} />
        <Route path="/signup" element={<Signup />} />
        <Route path="/reset-password" element={<ResetPassword />} />

        {/* Protected Routes */}
        <Route
          path="/admin"
          element={
            <ProtectedRoute allowedRole="admin">
              <AdminDashboard />
            </ProtectedRoute>
          }
        />

        <Route
          path="/coordinator"
          element={
            <ProtectedRoute allowedRole="coordinator">
              <CoordinatorDashboard />
            </ProtectedRoute>
          }
        />

        <Route
          path="/user"
          element={
            <ProtectedRoute allowedRole="user">
              <UserDashboard />
            </ProtectedRoute>
          }
        />
      </Routes>
    </BrowserRouter>
  )
}

export default App