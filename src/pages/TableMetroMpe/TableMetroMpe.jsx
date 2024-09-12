import React, { useEffect, useState } from 'react';
import {
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Paper,
  Button,
  IconButton,
} from '@mui/material';
import EditIcon from '@mui/icons-material/Edit';
import { getFirestore, collection, getDocs } from 'firebase/firestore';
import {
  getStorage,
  ref,
  listAll,
  getDownloadURL,
  uploadBytes,
} from 'firebase/storage';
import { app } from '../../services/firebase';
import { useNavigate } from 'react-router-dom';
import { toast } from 'react-toastify';

const db = getFirestore(app);
const storage = getStorage(app);

const TableMetroMpe = () => {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const navigate = useNavigate();

  useEffect(() => {
    const fetchData = async () => {
      try {
        const querySnapshot = await getDocs(collection(db, 'formMetro'));
        const data = await Promise.all(
          querySnapshot.docs.map(async (doc) => {
            const docData = doc.data();
            // console.log('Document data:', docData); // Log de depuração

            const folderRef = ref(storage, `${doc.id}/`);
            // console.log('Folder ref:', folderRef); // Log de depuração
            let fileUrl = null;
            try {
              const listResult = await listAll(folderRef);
              if (listResult.items.length > 0) {
                const fileRef = listResult.items[0]; // Pega o primeiro arquivo na pasta
                fileUrl = await getDownloadURL(fileRef);
              }
            } catch (error) {
              if (error.code === 'storage/object-not-found') {
                console.log(`File not found for document ${doc.id}`);
                toast.error('Arquivo não encontrado!');
              } else {
                throw error;
              }
            }

            return {
              id: doc.id,
              date: docData.date,
              letterNumber: docData.letterNumber,
              subject: docData.subject,
              responseRequired: docData.responseRequired,
              responseLetterNumber: docData.responseLetterNumber,
              fileUrl: fileUrl,
            };
          })
        );

        setRows(data);
        setLoading(false);
      } catch (err) {
        console.error('Error fetching data:', err);
        toast.error('Erro ao buscar dados!');
        setError(err);
        setLoading(false);
      }
    };

    fetchData();
  }, []);

  const handleFileUpload = async (e, docId) => {
    const file = e.target.files[0];
    if (!file) return;

    const storageRef = ref(storage, `${docId}/${file.name}`);
    try {
      await uploadBytes(storageRef, file);
      // alert('File uploaded successfully!');
      toast.success('Arquivo enviado com sucesso!');
      window.location.reload(); // Reload the page to update the table
    } catch (error) {
      console.error('Error uploading file: ', error);
      // alert('Error uploading file');
      toast.error('Erro ao enviar arquivo!');
    }
  };

  const handleEdit = (row) => {
    navigate('/metro/new', { state: { ...row, isEdit: true } });
  };

  if (loading) {
    return <div>Loading...</div>;
  }

  if (error) {
    return <div>Error: {error.message}</div>;
  }

  return (
    <div style={{ marginTop: '8rem' }}>
      <Button
        variant="contained"
        color="primary"
        onClick={() => navigate('/metro/new')}
        style={{ marginBottom: '20px' }}
      >
        Criar Nova Carta
      </Button>
      <TableContainer component={Paper}>
        <Table>
          <TableHead>
            <TableRow>
              <TableCell style={{ textAlign: 'center' }}>Data</TableCell>
              <TableCell style={{ textAlign: 'center' }}>Nº da Carta</TableCell>
              <TableCell style={{ textAlign: 'center' }}>Assunto</TableCell>
              <TableCell style={{ textAlign: 'center' }}>
                Cabe Resposta
              </TableCell>
              <TableCell style={{ textAlign: 'center' }}>
                Nº da Carta Resposta
              </TableCell>
              <TableCell style={{ textAlign: 'center' }}>Editar</TableCell>
              <TableCell style={{ textAlign: 'right' }}>
                Visualizar Carta
              </TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {rows.map((row) => (
              <TableRow key={row.id}>
                <TableCell style={{ textAlign: 'center' }}>
                  {row.date}
                </TableCell>
                <TableCell style={{ textAlign: 'center' }}>
                  {row.letterNumber}
                </TableCell>
                <TableCell style={{ textAlign: 'center' }}>
                  {row.subject}
                </TableCell>
                <TableCell style={{ textAlign: 'center' }}>
                  {row.responseRequired === 'yes' ? 'Sim' : 'Não'}
                </TableCell>
                <TableCell style={{ textAlign: 'center' }}>
                  {row.responseLetterNumber}
                </TableCell>
                <TableCell style={{ textAlign: 'center' }}>
                  <IconButton onClick={() => handleEdit(row)}>
                    <EditIcon />
                  </IconButton>
                </TableCell>
                <TableCell style={{ textAlign: 'right' }}>
                  {row.fileUrl ? (
                    <Button
                      variant="contained"
                      color="primary"
                      href={row.fileUrl}
                      target="_blank"
                    >
                      Visualizar Carta
                    </Button>
                  ) : (
                    <Button
                      variant="contained"
                      component="label"
                      color="secondary"
                    >
                      Inserir Carta
                      <input
                        type="file"
                        accept="application/pdf"
                        hidden
                        onChange={(e) => handleFileUpload(e, row.id)}
                      />
                    </Button>
                  )}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </TableContainer>
    </div>
  );
};

export default TableMetroMpe;
