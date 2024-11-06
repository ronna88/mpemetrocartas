import React, { useEffect, useState } from 'react';
import algoliasearch from 'algoliasearch';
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
  TablePagination,
  TextField,
  Box,
} from '@mui/material';
import EditIcon from '@mui/icons-material/Edit';
import TrashIcon from '@mui/icons-material/Delete';
import {
  getFirestore,
  collection,
  getDocs,
  getDoc,
  doc,
  query,
  orderBy,
  where,
  limit,
  startAfter,
  endBefore,
  deleteDoc,
} from 'firebase/firestore';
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
import { format, parseISO } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { useAuth } from '../../services/auth';

const db = getFirestore(app);
const storage = getStorage(app);

// Configuração do Algolia
const searchClient = algoliasearch(
  import.meta.env.VITE_ALGOLIA_APP_ID,
  import.meta.env.VITE_ALGOLIA_API_KEY
);
const index = searchClient.initIndex(import.meta.env.VITE_ALGOLIA_INDEX_METRO);

const TableMetroMpe = () => {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [page, setPage] = useState(0);
  const [rowsPerPage, setRowsPerPage] = useState(20);
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [firstDoc, setFirstDoc] = useState(null);
  const [lastDoc, setLastDoc] = useState(null);
  const [hasMore, setHasMore] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const { user, role } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    fetchData();
  }, [page]);

  const fetchData = async (start = '', end = '', back = false) => {
    setLoading(true);
    try {
      let q;
      if (start && end) {
        q = query(
          collection(db, 'formMetro'),
          where('date', '>=', start),
          where('date', '<=', end),
          orderBy('date', 'desc'),
          limit(rowsPerPage + 1)
        );
      } else {
        q = query(
          collection(db, 'formMetro'),
          orderBy('date', 'desc'),
          limit(rowsPerPage + 1)
        );
      }

      if (back) {
        q = query(q, endBefore(firstDoc));
      } else {
        if (lastDoc) {
          q = query(q, startAfter(lastDoc));
        }
      }

      const querySnapshot = await getDocs(q);
      const data = await Promise.all(
        querySnapshot.docs.map(async (doc) => {
          const docData = doc.data();
          const folderRef = ref(storage, `${doc.id}/`);
          let fileUrl = null;
          try {
            const listResult = await listAll(folderRef);
            if (listResult.items.length > 0) {
              const fileRef = listResult.items[0];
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
            receiver: docData.receiver,
            responseRequired: docData.responseRequired,
            responseLetterNumber: docData.responseLetterNumber,
            fileUrl: fileUrl,
          };
        })
      );

      setRows(data);
      setFirstDoc(querySnapshot.docs[1]);
      setLastDoc(querySnapshot.docs[querySnapshot.docs.length - 2]);
      setHasMore(querySnapshot.docs.length > rowsPerPage);
      setLoading(false);
    } catch (err) {
      console.error('Error fetching data:', err);
      toast.error('Erro ao buscar dados!');
      setError(err);
      setLoading(false);
    }
  };

  const handleFileUpload = async (e, docId) => {
    console.log('docId', docId);
    console.log('Upload file', e.target.files[0]);
    const file = e.target.files[0];
    if (!file) return;

    const storageRef = ref(storage, `${docId}/${file.name}`);
    try {
      await uploadBytes(storageRef, file);
      toast.success('Arquivo enviado com sucesso!');
      window.location.reload();
    } catch (error) {
      console.error('Error uploading file: ', error);
      toast.error('Erro ao enviar arquivo!');
    }
  };

  const handleEdit = (row) => {
    navigate('/metro/new', { state: { ...row, isEdit: true } });
  };

  const handleDelete = async (row) => {
    if (window.confirm('Deseja realmente excluir esta carta?')) {
      try {
        await deleteDoc(doc(db, 'formMetro', row.id));
        toast.success('Carta excluída com sucesso!');
        navigate('/metro');
        setRows(rows.filter((r) => r.id !== row.id));
      } catch (error) {
        console.error('Error deleting document: ', error);
        toast.error('Erro ao excluir carta!');
      }

      if (row.fileUrl) {
        const folderRef = ref(storage, `${row.id}/`);
        try {
          const listResult = await listAll(folderRef);
          const deletePromises = listResult.items.map((item) =>
            deleteObject(item)
          );
          await Promise.all(deletePromises);
          toast.success('Carta excluída com sucesso!');
        } catch (error) {
          console.error('Error deleting folder: ', error);
          toast.error('Erro ao excluir pasta!');
        }
      }
    }
  };

  const handleChangePage = (event, newPage) => {
    if (newPage > page && hasMore) {
      fetchData(startDate, endDate, false);
    }
    if (newPage < page) {
      setLastDoc(null);

      fetchData(startDate, endDate, true);
    }
    setPage(newPage);
  };

  const handleChangeRowsPerPage = (event) => {
    setRowsPerPage(parseInt(event.target.value, 10));
    setPage(0);
  };

  const handleStartDateChange = (event) => {
    setStartDate(event.target.value);
  };

  const handleEndDateChange = (event) => {
    setEndDate(event.target.value);
  };

  const handleSearch = async () => {
    setLoading(true);
    try {
      const algoliaResults = await index.search(searchQuery, {
        attributesToRetrieve: ['objectID', 'subject', 'letterNumber'],
        hitsPerPage: rowsPerPage,
      });

      console.log('Algolia results:', algoliaResults);
      const algoliaIds = algoliaResults.hits.map((hit) => hit.objectID);

      console.log('Algolia IDs:', algoliaIds);
      const q = query(
        collection(db, 'formMetro'),
        where('__name__', 'in', algoliaIds)
      );

      let data2 = [];
      for (let i = 0; i < algoliaIds.length; i++) {
        console.log('Search Doc - Algolia ID:', algoliaIds[i]);
        const docSnap = await getDoc(doc(db, 'formMetro', algoliaIds[i]));
        data2.push(docSnap.data());
      }

      console.log('Data2:', data2);
      const querySnapshot = await getDocs(q);
      const data = await Promise.all(
        querySnapshot.docs.map(async (doc) => {
          const docData = doc.data();
          const folderRef = ref(storage, `${doc.id}/`);
          let fileUrl = null;
          try {
            const listResult = await listAll(folderRef);
            if (listResult.items.length > 0) {
              const fileRef = listResult.items[0];
              fileUrl = await getDownloadURL(fileRef);
              console.log('fileUrl: ' + fileUrl);
            }
          } catch (error) {
            if (error.code === 'storage/object-not-found') {
              console.log(`File not found for document ${doc.id}`);
              toast.error('Arquivo não encontrado!');
            } else {
              throw error;
            }
          }

          let a = {
            id: doc.id,
            date: docData.date,
            letterNumber: docData.letterNumber,
            subject: docData.subject,
            receiver: docData.receiver,
            responseRequired: docData.responseRequired,
            responseLetterNumber: docData.responseLetterNumber,
            fileUrl: fileUrl,
          };

          console.log(a);
        })
      );

      setRows(data2);
      setLoading(false);
    } catch (err) {
      console.error('Error fetching data:', err);
      toast.error('Erro ao buscar dados!');
      setError(err);
      setLoading(false);
    }
  };

  useEffect(() => {}, [rows]);

  if (loading) {
    return <div>Loading...</div>;
  }

  if (error) {
    return <div>Error: {error.message}</div>;
  }

  return (
    <div style={{ marginTop: '8rem' }}>
      {role === 'editor' && (
        <Button
          variant="contained"
          color="primary"
          onClick={() => navigate('/metro/new')}
          style={{ marginBottom: '20px' }}
        >
          Criar Nova Carta
        </Button>
      )}
      <Box
        display="flex"
        alignItems="center"
        marginBottom="20px"
        style={{
          display: 'flex',
          marginLeft: 'auto',
          marginRight: 'auto',
          width: '50%',
        }}
      >
        <TextField
          label="Data de Início"
          type="date"
          variant="outlined"
          fullWidth
          value={startDate}
          onChange={handleStartDateChange}
          InputLabelProps={{
            shrink: true,
          }}
        />
        <TextField
          label="Data de Fim"
          type="date"
          variant="outlined"
          fullWidth
          value={endDate}
          onChange={handleEndDateChange}
          InputLabelProps={{
            shrink: true,
          }}
          style={{ marginLeft: '10px' }}
        />
        <Button
          variant="contained"
          color="primary"
          onClick={handleSearch}
          style={{ marginLeft: '10px', width: '200px' }}
        >
          Buscar
        </Button>
      </Box>
      <Box
        display="flex"
        alignItems="center"
        marginBottom="20px"
        style={{
          display: 'flex',
          marginLeft: 'auto',
          marginRight: 'auto',
          width: '50%',
        }}
      >
        <TextField
          label="Pesquisar Assunto"
          type="text"
          variant="outlined"
          fullWidth
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          style={{ marginRight: '10px' }}
        />
        <Button
          variant="contained"
          color="primary"
          onClick={handleSearch}
          style={{ width: '200px' }}
        >
          Pesquisar
        </Button>
      </Box>
      <TableContainer component={Paper}>
        <Table>
          <TableHead>
            <TableRow>
              <TableCell style={{ textAlign: 'center' }}>Data</TableCell>
              <TableCell style={{ textAlign: 'left' }}>Nº da Carta</TableCell>
              <TableCell style={{ textAlign: 'left' }}>Assunto</TableCell>
              <TableCell style={{ textAlign: 'left' }}>Destinatário</TableCell>
              <TableCell style={{ textAlign: 'left' }}>
                Nº da Carta Resposta
              </TableCell>
              <TableCell style={{ textAlign: 'center' }}>
                Editar / Excluir
              </TableCell>
              <TableCell style={{ textAlign: 'right' }}>
                Visualizar Carta
              </TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {rows.map((row) => (
              <TableRow key={row.id}>
                <TableCell style={{ textAlign: 'center' }}>
                  {format(parseISO(row.date), 'dd/MM/yyyy', { locale: ptBR })}
                </TableCell>
                <TableCell style={{ textAlign: 'left' }}>
                  {row.letterNumber}
                </TableCell>
                <TableCell style={{ textAlign: 'left' }}>
                  {row.subject}
                </TableCell>
                <TableCell style={{ textAlign: 'left' }}>
                  {row.receiver}
                </TableCell>
                <TableCell style={{ textAlign: 'left' }}>
                  {row.responseLetterNumber}
                </TableCell>
                <TableCell style={{ textAlign: 'center' }}>
                  {role === 'editor' && (
                    <>
                      <IconButton onClick={() => handleEdit(row)}>
                        <EditIcon />
                      </IconButton>
                      <IconButton onClick={() => handleDelete(row)}>
                        <TrashIcon />
                      </IconButton>
                    </>
                  )}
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
                    role === 'editor' && (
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
                    )
                  )}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </TableContainer>
      <TablePagination
        rowsPerPageOptions={[5, 10, 20, 50]}
        component="div"
        count={-1}
        rowsPerPage={rowsPerPage}
        page={page}
        onPageChange={handleChangePage}
        onRowsPerPageChange={handleChangeRowsPerPage}
        nextIconButtonProps={{ disabled: !hasMore }}
        backIconButtonProps={{ disabled: page === 0 }}
      />
    </div>
  );
};

export default TableMetroMpe;
