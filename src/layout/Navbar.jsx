import React, { useState } from 'react';
import {
  AppBar,
  Toolbar,
  Typography,
  Button,
  Avatar,
  Menu,
  MenuItem,
  IconButton,
} from '@mui/material';
import { Link } from 'react-router-dom';
import { AccountCircle } from '@mui/icons-material';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../services/auth.jsx'; // Ajuste o caminho conforme necessário

const Navbar = () => {
  const [anchorEl, setAnchorEl] = useState(null);
  const [loggedIn, setLoggedIn] = useState(false);
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  const handleMenu = (event) => {
    setAnchorEl(event.currentTarget);
  };

  const handleClose = () => {
    setAnchorEl(null);
  };

  return (
    <AppBar
      position="static"
      sx={{
        backgroundColor: 'white',
        color: 'black',
        marginBottom: '2rem',
      }}
    >
      <Toolbar>
        <Typography variant="h6" component="div" sx={{ flexGrow: 1 }}>
          <Button
            color="inherit"
            component={Link}
            to="/"
            sx={{ marginRight: 2 }}
          >
            {'MPE -> METRÔ'}
          </Button>
          <Button
            color="inherit"
            component={Link}
            to="/metro"
            sx={{ marginRight: 2 }}
          >
            {'METRÔ -> MPE'}
          </Button>
        </Typography>
        {user ? (
          <div>
            <Typography
              variant="body1"
              component="span"
              sx={{ marginRight: 2 }}
            >
              {user.email}
            </Typography>
            <Button color="inherit" onClick={handleLogout}>
              Logout
            </Button>
          </div>
        ) : (
          ''
        )}
      </Toolbar>
    </AppBar>
  );
};

export default Navbar;
