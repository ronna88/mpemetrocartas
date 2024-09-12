import React, { useEffect, useState } from 'react';
import {
  TextField,
  Button,
  RadioGroup,
  FormControlLabel,
  Radio,
  FormControl,
  FormLabel,
} from '@mui/material';
import { useNavigate } from 'react-router-dom';
import { useLocation } from 'react-router-dom';
import { app } from '../../services/firebase';
import {
  getFirestore,
  collection,
  addDoc,
  doc,
  setDoc,
} from 'firebase/firestore';
import { getStorage, ref, uploadBytes } from 'firebase/storage';
import { getAuth } from 'firebase/auth';
import { toast } from 'react-toastify';

const db = getFirestore(app);
const storage = getStorage(app);
const auth = getAuth(app);

const FormMpe = () => {
  const location = useLocation();
  const [formData, setFormData] = useState({
    date: '',
    letterNumber: '',
    subject: '',
    sender: '',
    responseRequired: '',
    responseLetterNumber: '',
    file: null,
  });
  const navigate = useNavigate();

  useEffect(() => {
    if (location.state && location.state.isEdit) {
      setFormData(location.state);
    }
    console.log('Edit form data:', location.state); // Log de depuração
  }, [location.state]);

  const handleChange = (e) => {
    const { name, value, files } = e.target;
    setFormData({
      ...formData,
      [name]: files ? files[0] : value,
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      let docRef;

      if (formData.id) {
        await setDoc(doc(db, 'formMpe', formData.id), {
          date: formData.date || '',
          letterNumber: formData.letterNumber || '',
          subject: formData.subject || '',
          sender: formData.sender || '',
          responseRequired: formData.responseRequired || '',
          responseLetterNumber: formData.responseLetterNumber || '',
        });
      } else {
        docRef = await addDoc(collection(db, 'formMpe'), {
          date: formData.date,
          letterNumber: formData.letterNumber,
          subject: formData.subject,
          sender: formData.sender,
          responseRequired: formData.responseRequired,
          responseLetterNumber: formData.responseLetterNumber,
        });
      }

      if (formData.file === null) {
        // alert('Form submitted successfully!');
        toast.success('Formulário enviado com sucesso!');
        navigate('/');
        return;
      }

      if (!formData.file) {
        toast.success('Formulário enviado com sucesso!');
        navigate('/');
        return;
      }

      const storageRef = ref(storage, `${docRef.id}/${formData.file.name}`);
      await uploadBytes(storageRef, formData.file);

      // alert('Form submitted successfully!');
      toast.success('Formulário enviado com sucesso!');
      navigate('/');
    } catch (error) {
      console.error('Error submitting form: ', error.message);
      console.error('Error details: ', error);
      // alert('Error submitting form');
      toast.error('Erro ao enviar o formulário');
      navigate('/');
    }
  };

  return (
    <div
      style={{
        display: 'flex',
        justifyContent: 'center',
      }}
    >
      <form onSubmit={handleSubmit} style={{ width: '50%' }}>
        <TextField
          label="Data"
          type="date"
          name="date"
          value={formData.date}
          onChange={handleChange}
          InputLabelProps={{
            shrink: true,
            style: { fontWeight: 'bold' }, // Define o rótulo em negrito
          }}
          fullWidth
          margin="normal"
        />
        <TextField
          label="Nº da Carta"
          name="letterNumber"
          value={formData.letterNumber}
          onChange={handleChange}
          fullWidth
          InputLabelProps={{
            shrink: true,
            style: { fontWeight: 'bold' }, // Define o rótulo em negrito
          }}
          margin="normal"
        />
        <TextField
          label="Assunto"
          name="subject"
          value={formData.subject}
          onChange={handleChange}
          fullWidth
          InputLabelProps={{
            shrink: true,
            style: { fontWeight: 'bold' }, // Define o rótulo em negrito
          }}
          margin="normal"
        />
        <TextField
          label="Emitente"
          name="sender"
          value={formData.sender}
          onChange={handleChange}
          fullWidth
          InputLabelProps={{
            shrink: true,
            style: { fontWeight: 'bold' }, // Define o rótulo em negrito
          }}
          margin="normal"
        />
        <FormControl component="fieldset" margin="normal">
          <FormLabel component="legend">
            <strong>Cabe Resposta</strong>
          </FormLabel>
          <RadioGroup
            name="responseRequired"
            value={formData.responseRequired}
            onChange={handleChange}
          >
            <FormControlLabel value="yes" control={<Radio />} label="Sim" />
            <FormControlLabel value="no" control={<Radio />} label="Não" />
          </RadioGroup>
        </FormControl>
        <TextField
          label="Nº da carta de resposta do METRÔ"
          name="responseLetterNumber"
          value={formData.responseLetterNumber}
          onChange={handleChange}
          fullWidth
          InputLabelProps={{
            shrink: true,
            style: { fontWeight: 'bold' }, // Define o rótulo em negrito
          }}
          margin="normal"
        />
        <TextField
          variant="outlined"
          margin="normal"
          fullWidth
          type="file"
          name="file"
          accept="application/pdf"
          onChange={handleChange}
          InputLabelProps={{
            shrink: true,
            style: { fontWeight: 'bold' }, // Define o rótulo em negrito
          }}
          label="Carta em PDF"
        />
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'center',
            justifyItems: 'center',
            alignItems: 'center',
            gap: '1rem',
          }}
        >
          <Button
            type="submit"
            variant="contained"
            color="primary"
            margin="normal"
          >
            Salvar
          </Button>
        </div>
      </form>
    </div>
  );
};

export default FormMpe;
