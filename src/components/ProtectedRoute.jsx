// import { useState, useEffect } from 'react'
// import { Navigate } from 'react-router-dom'
// import { supabase } from '../supabase'

// function ProtectedRoute({ children, allowedRole }) {
//   const [status, setStatus] = useState('checking')

//   useEffect(() => {
//     const checkAccess = async () => {
//       const {
//         data: { session }
//       } = await supabase.auth.getSession()

//       if (!session) {
//         setStatus('denied')
//         return
//       }


//       const { data: roleData, error } = await supabase.rpc(
//         'check_email_roles'
//       )

//       if (error || !roleData) {
//         console.error(error)
//         setStatus('denied')
//         return
//       }

//       const roles = []

//       if (roleData.isAdmin) roles.push('admin')
//       if (roleData.isCoordinator) roles.push('coordinator')
//       if (roleData.isUser) roles.push('user')

//       setStatus(
//         roles.includes(allowedRole)
//           ? 'allowed'
//           : 'denied'
//       )
//     }

//     checkAccess()
//   }, [allowedRole])

//   if (status === 'checking') {
//     return <p>Checking access...</p>
//   }

//   if (status === 'denied') {
//     return <Navigate to="/" replace />
//   }

//   return children
// }

// export default ProtectedRoute
import { useState, useEffect } from 'react'
import { Navigate } from 'react-router-dom'
import { supabase } from '../supabase'

function ProtectedRoute({ children, allowedRole }) {
  const [status, setStatus] = useState('checking')

  useEffect(() => {
    const checkAccess = async () => {
      try {
        const {
          data: { session },
          error: sessionError
        } = await supabase.auth.getSession()

        if (sessionError || !session) {
          setStatus('denied')
          return
        }

        const { data: roleData, error } = await supabase.rpc(
          'check_email_roles'
        )

        if (error || !roleData) {
          console.error(error)
          setStatus('denied')
          return
        }

        const roles = []

        if (roleData.isAdmin) roles.push('admin')
        if (roleData.isCoordinator) roles.push('coordinator')
        if (roleData.isUser) roles.push('user')

        setStatus(
          roles.includes(allowedRole)
            ? 'allowed'
            : 'denied'
        )
      } catch (err) {
        console.error('Error in validation layer:', err)
        setStatus('denied')
      }
    }

    checkAccess()
  }, [allowedRole])

  if (status === 'checking') {
    return <p>Checking access...</p>
  }

  if (status === 'denied') {
    return <Navigate to="/" replace />
  }

  return children
}

export default ProtectedRoute